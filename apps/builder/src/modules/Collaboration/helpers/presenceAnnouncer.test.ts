import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPresenceAnnouncer, LEFT_GRACE_MS, READING_SAID_AFTER_MS } from './presenceAnnouncer';

import type { PresenceAnnouncement } from './presenceAnnouncer';
import type { AgentDoing } from '@plitzi/sdk-shared';

const ada = { instanceId: 'tab-ada' };
const otherTab = { instanceId: 'tab-admin-2' };

const agent = (doing: AgentDoing) => ({ instanceId: 'claude', agent: { doing } });

const setUp = () => {
  const said: [string, PresenceAnnouncement][] = [];
  const announcer = createPresenceAnnouncer<{ instanceId: string; agent?: { doing: AgentDoing } }>(
    (collaborator, announcement) => said.push([collaborator.instanceId, announcement])
  );

  return { announcer, said };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('what presence is said', () => {
  it('says who joins, once', () => {
    const { announcer, said } = setUp();

    announcer.connected(ada);
    announcer.connected(ada);

    expect(said).toEqual([['tab-ada', 'joined']]);
  });

  /**
   * A server that restarted closed every socket at once, and each builder that came back announced itself again:
   * "admin joined" for an admin who had never left — another tab of your own among them.
   */
  it('says nothing when the ones already here reconnect after the server restarted', () => {
    const { announcer, said } = setUp();
    announcer.present([ada, otherTab]);

    // The server's shutdown releases every lease, then each socket comes back.
    announcer.disconnected(ada);
    announcer.disconnected(otherTab);
    announcer.connected(otherTab);
    announcer.present([otherTab]);
    announcer.connected(ada);
    vi.advanceTimersByTime(LEFT_GRACE_MS * 2);

    expect(said).toEqual([]);
  });

  it('says who left once they have not come back, and their return is a join again', () => {
    const { announcer, said } = setUp();
    announcer.present([ada]);

    announcer.disconnected(ada);
    vi.advanceTimersByTime(LEFT_GRACE_MS - 1);
    expect(said).toEqual([]);

    vi.advanceTimersByTime(1);
    announcer.connected(ada);

    expect(said).toEqual([
      ['tab-ada', 'left'],
      ['tab-ada', 'joined']
    ]);
  });

  it('says nothing more once disposed', () => {
    const { announcer, said } = setUp();
    announcer.present([ada]);

    announcer.disconnected(ada);
    announcer.dispose();
    vi.advanceTimersByTime(LEFT_GRACE_MS);

    expect(said).toEqual([]);
  });
});

describe('what is said of an agent', () => {
  it('says it reads once it has read a while, and that it edits at its first write — each once', () => {
    const { announcer, said } = setUp();

    announcer.connected(agent('reading'));
    expect(said).toEqual([]);
    vi.advanceTimersByTime(READING_SAID_AFTER_MS);
    announcer.connected(agent('editing'));
    announcer.connected(agent('reading'));
    vi.advanceTimersByTime(READING_SAID_AFTER_MS);
    announcer.connected(agent('editing'));

    expect(said).toEqual([
      ['claude', 'reading'],
      ['claude', 'editing']
    ]);
  });

  it('says only that it edits when it writes right after it read', () => {
    const { announcer, said } = setUp();

    announcer.connected(agent('reading'));
    announcer.connected(agent('editing'));
    vi.advanceTimersByTime(READING_SAID_AFTER_MS);

    expect(said).toEqual([['claude', 'editing']]);
  });

  it('says as it goes the most it did', () => {
    const { announcer, said } = setUp();
    const leave = (doing: AgentDoing) => {
      announcer.disconnected(agent(doing));
      vi.advanceTimersByTime(LEFT_GRACE_MS);
    };

    announcer.connected(agent('reading'));
    vi.advanceTimersByTime(READING_SAID_AFTER_MS);
    leave('reading');
    announcer.connected(agent('editing'));
    leave('reading');

    expect(said.map(([, what]) => what)).toEqual(['reading', 'stoppedReading', 'editing', 'stoppedEditing']);
  });

  it('is none of it news on connecting', () => {
    const { announcer, said } = setUp();

    announcer.present([agent('editing')]);
    announcer.connected(agent('reading'));
    announcer.connected(agent('editing'));
    vi.advanceTimersByTime(READING_SAID_AFTER_MS);

    expect(said).toEqual([]);
  });
});
