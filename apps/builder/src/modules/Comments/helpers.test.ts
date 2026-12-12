import { CombinedGraphQLErrors } from '@apollo/client/core';
import { describe, expect, it } from 'vitest';

import {
  bodySegments,
  contextLabel,
  elementOf,
  doneLooking,
  gatherPins,
  isForViewer,
  isFromSource,
  mentionAsked,
  mentionCardPlace,
  mentionsOfViewer,
  pendingByElement,
  personLoad,
  pinCorner,
  pinsByElement,
  popoverPlace,
  revertedMessage,
  refusalOf,
  samePlaces,
  shownThreads,
  statusSetterOf,
  suggestedPeople,
  threadAsked,
  unreadMentionsOf,
  waitingForViewer,
  withMention,
  withoutThread,
  withThread,
  writerOf
} from './helpers';

import type { CommentViewer } from './helpers';
import type { Element } from '@plitzi/sdk-shared';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';
import type { InboxItem } from '@plitzi/sdk-shared/notifications';

const thread = (id: string, elementId: string, status: CommentStatus, updatedAt = 1): CommentThread => ({
  id,
  elementId,
  pageId: 'home',
  context: { breakpoint: 'desktop' },
  status,
  messages: [{ id: `${id}-1`, author: { userId: 1, name: 'Ana' }, at: 1, body: 'Hi' }],
  createdAt: 1,
  updatedAt,
  visibility: 'team'
});

/** A reader with no unread mention: what each test names unless it is about one. */
const viewer = (userId: number): CommentViewer => ({ userId, unreadMentions: new Set() });

const nobody: CommentViewer = { userId: null, unreadMentions: new Set() };

describe('the threads as the builder holds them', () => {
  it('puts a thread in its place, the latest touched first, and takes one out by its id', () => {
    const list = [thread('a', 'hero', 'open', 3), thread('b', 'card', 'open', 2)];

    expect(withThread(list, thread('b', 'card', 'resolved', 5)).map(each => [each.id, each.status])).toEqual([
      ['b', 'resolved'],
      ['a', 'open']
    ]);
    expect(withThread(list, thread('c', 'card', 'open', 1)).map(each => each.id)).toEqual(['a', 'b', 'c']);
    expect(withoutThread(list, 'a').map(each => each.id)).toEqual(['b']);
  });

  it('counts the threads still waiting by element, never a resolved one', () => {
    const counts = pendingByElement([
      thread('a', 'hero', 'open'),
      thread('b', 'hero', 'addressed'),
      thread('c', 'card', 'resolved'),
      thread('d', 'card', 'in-progress')
    ]);

    expect([...counts]).toEqual([
      ['hero', 2],
      ['card', 1]
    ]);
  });

  it('lists what the panel shows, narrowed to an element when asked', () => {
    const list = [thread('a', 'hero', 'open'), thread('b', 'hero', 'resolved'), thread('c', 'card', 'addressed')];

    expect(shownThreads(list, 'pending', undefined, nobody).map(each => each.id)).toEqual(['a', 'c']);
    expect(shownThreads(list, 'resolved', undefined, nobody).map(each => each.id)).toEqual(['b']);
    expect(shownThreads(list, 'all', 'hero', nobody).map(each => each.id)).toEqual(['a', 'b']);
  });
});

describe('words and places', () => {
  it('says where the element was seen', () => {
    expect(contextLabel({ breakpoint: 'mobile', state: 'hover', theme: 'dark' })).toBe('Mobile · Hover · Dark');
    expect(contextLabel({ breakpoint: 'desktop' })).toBe('Desktop');
  });

  it('finds an element in the pages’ tree or a component’s, and none once it is gone', () => {
    const hero = { id: 'hero' } as Element;
    const title = { id: 'card-title' } as Element;
    const schema = {
      flat: { hero },
      components: { card: { id: 'card', rootId: 'card-root', flat: { 'card-title': title } } }
    };

    expect(elementOf(schema, 'hero')).toBe(hero);
    expect(elementOf(schema, 'card-title')).toBe(title);
    expect(elementOf(schema, 'gone')).toBeUndefined();
  });

  it('reads the server’s refusal, and nothing out of any other error', () => {
    expect(refusalOf(new CombinedGraphQLErrors({ errors: [{ message: 'body is the message' }] }))).toBe(
      'body is the message'
    );
    expect(refusalOf(new Error('offline'))).toBeUndefined();
  });

  it('tells pins that stand the same from pins that moved', () => {
    const pin = { elementIds: ['hero'], count: 1, x: 10, y: 20 };

    expect(samePlaces([pin], [{ ...pin }])).toBe(true);
    expect(samePlaces([pin], [{ ...pin, y: 21 }])).toBe(false);
    expect(samePlaces([pin], [])).toBe(false);
  });
});

describe('writerOf', () => {
  it('names an agent by its application and whom it wrote for, a person by their name', () => {
    expect(writerOf({ author: { userId: 7, name: 'ana' }, client: 'Claude' })).toBe('Claude · for ana');
    expect(writerOf({ author: { userId: 7, name: 'ana' } })).toBe('ana');
    expect(writerOf({ author: { userId: null, name: '' } })).toBe('Someone');
  });
});

describe('who a thread is for', () => {
  const ana = { userId: 1, name: 'ana' };
  const bruno = { userId: 2, name: 'Bruno' };
  const assigned = { ...thread('a', 'hero', 'open'), assignee: bruno };
  const mentioning = {
    ...thread('m', 'hero', 'open'),
    messages: [{ id: 'm-1', author: ana, at: 1, body: '@Bruno look', mentions: [bruno] }]
  };
  const done = { ...assigned, id: 'd', status: 'resolved' as const };

  const brunoUnread = { userId: 2, unreadMentions: new Set(['m']) };

  it('is the reader’s when assigned to them, or naming them until they read it, and never nobody’s', () => {
    expect(isForViewer(assigned, brunoUnread)).toBe(true);
    expect(isForViewer(mentioning, brunoUnread)).toBe(true);
    expect(isForViewer(mentioning, viewer(2))).toBe(false);
    expect(isForViewer(assigned, viewer(1))).toBe(false);
    expect(isForViewer(assigned, nobody)).toBe(false);
  });

  it('counts and lists only those still waiting', () => {
    expect(waitingForViewer([assigned, mentioning, done], brunoUnread)).toBe(2);
    expect(waitingForViewer([assigned, mentioning, done], viewer(2))).toBe(1);
    expect(
      shownThreads([assigned, mentioning, done, thread('x', 'hero', 'open')], 'mine', undefined, brunoUnread)
    ).toEqual([assigned, mentioning]);
  });
});

describe('writing a mention', () => {
  const people = [
    { userId: 1, name: 'ana' },
    { userId: 2, name: 'Bruno' },
    { userId: 3, name: 'mariana' }
  ];

  it('reads the name being written after @, never inside an address', () => {
    expect(mentionAsked('Hi @an', 6)).toEqual({ start: 3, query: 'an' });
    expect(mentionAsked('@', 1)).toEqual({ start: 0, query: '' });
    expect(mentionAsked('ana@exa', 7)).toBeUndefined();
    expect(mentionAsked('@ana done', 9)).toBeUndefined();
  });

  it('offers those a name starts first, then those it is in', () => {
    expect(suggestedPeople(people, 'an').map(person => person.name)).toEqual(['ana', 'mariana']);
    expect(suggestedPeople(people, 'BR').map(person => person.name)).toEqual(['Bruno']);
  });

  it('writes the name in place, the caret after it', () => {
    expect(withMention('Hi @an, ok', { start: 3, query: 'an' }, 6, 'ana')).toEqual({
      text: 'Hi @ana , ok',
      caret: 8
    });
  });

  it('draws apart each @name of someone mentioned, and nothing else', () => {
    expect(bodySegments('@Bruno and @carla, thanks', [{ userId: 2, name: 'Bruno' }])).toEqual([
      { text: '@Bruno', person: { userId: 2, name: 'Bruno' } },
      { text: ' and @carla, thanks' }
    ]);
    expect(bodySegments('plain')).toEqual([{ text: 'plain' }]);
    // What the builder's API answers for a message that names nobody.
    expect(bodySegments('plain', null)).toEqual([{ text: 'plain' }]);
  });

  it('reads the thread a mail’s link asks for', () => {
    expect(threadAsked('?panel=comments&thread=t1')).toBe('t1');
    expect(threadAsked('?panel=comments')).toBeUndefined();
  });
});

describe('revertedMessage', () => {
  it('says what came back, what went and what stayed, in a line', () => {
    expect(revertedMessage({ restored: ['home', 'hero'], removed: ['note'], skipped: [], notUndone: [] })).toBe(
      'Undone: 2 given back, 1 taken out'
    );
    expect(
      revertedMessage({ restored: ['home'], removed: [], skipped: [{ id: 'x', why: 'gone' }], notUndone: ['style'] })
    ).toBe('Undone: 1 given back · 1 could not be · not undone: style');
  });
});

describe('keeping the canvas clear', () => {
  const day = 24 * 60 * 60 * 1000;
  const now = 100 * day;
  const at = (id: string, status: CommentStatus, updatedAt: number, elementId = 'hero') => ({
    ...thread(id, elementId, status, updatedAt),
    statusAt: updatedAt
  });

  it('pins only what asks for work, touched lately, by the reader’s choice', () => {
    const threads = [
      at('a', 'open', now - day),
      at('b', 'in-progress', now - day, 'faq'),
      at('c', 'addressed', now - day),
      at('d', 'open', now - 40 * day, 'old'),
      { ...at('e', 'open', now - day, 'mine'), assignee: { userId: 9, name: 'me' } }
    ];

    expect([...pinsByElement(threads, 'all', viewer(9), 14 * day, now)]).toEqual([
      ['hero', 1],
      ['faq', 1],
      ['mine', 1]
    ]);
    expect([...pinsByElement(threads, 'mine', viewer(9), 14 * day, now)]).toEqual([['mine', 1]]);
    expect(pinsByElement(threads, 'off', viewer(9), 14 * day, now).size).toBe(0);
  });

  it('gathers pins that would cover each other into one, counted', () => {
    expect(
      gatherPins([
        { elementIds: ['a'], count: 1, x: 100, y: 100 },
        { elementIds: ['b'], count: 2, x: 110, y: 105 },
        { elementIds: ['c'], count: 1, x: 300, y: 100 }
      ])
    ).toEqual([
      { elementIds: ['a', 'b'], count: 3, x: 100, y: 100 },
      { elementIds: ['c'], count: 1, x: 300, y: 100 }
    ]);
  });

  it('finds what looks done: addressed long ago, or about an element removed', () => {
    const found = doneLooking(
      [at('a', 'addressed', now - 10 * day), at('b', 'addressed', now - day), at('c', 'open', now, 'gone')],
      now,
      id => id !== 'gone'
    );

    expect(found.addressed.map(each => each.id)).toEqual(['a']);
    expect(found.detached.map(each => each.id)).toEqual(['c']);
  });

  it('counts a thread the reader opened and someone addressed as theirs to close', () => {
    const opened = {
      ...thread('a', 'hero', 'addressed'),
      messages: [{ id: 'm', author: { userId: 1, name: 'Ana' }, at: 1, body: 'Hi' }]
    };

    expect(isForViewer(opened, viewer(1))).toBe(true);
    expect(isForViewer({ ...opened, status: 'open' }, viewer(1))).toBe(false);
  });
});

describe('popoverPlace', () => {
  const screen = { width: 1440, height: 900 };

  it('stands beside the element’s top right corner, the iframe’s place added', () => {
    expect(popoverPlace({ left: 300, top: 60 }, { left: 100, right: 400, top: 200 }, screen)).toEqual({
      left: 708,
      top: 260
    });
  });

  it('goes to the element’s left when the window has no room on its right, and stays inside it', () => {
    expect(popoverPlace({ left: 300, top: 60 }, { left: 800, right: 1100, top: 880 }, screen)).toEqual({
      left: 772,
      top: 532
    });
  });
});

describe('the mentions the reader has not read', () => {
  const item = (id: string, overrides: Partial<InboxItem> = {}): InboxItem => ({
    id,
    spaceId: 49,
    spaceName: 'Shop',
    kind: 'mention',
    title: 'x',
    link: { panel: 'comments', threadId: `t-${id}` },
    at: 1,
    read: false,
    ...overrides
  });

  it('are the unread mention notices of this space, by thread', () => {
    const items = [
      item('a'),
      item('b', { read: true }),
      item('c', { kind: 'assigned' }),
      item('d', { spaceId: 50 }),
      item('e', { link: { panel: 'reviews', reviewId: 'r' } })
    ];

    expect([...unreadMentionsOf(items, 49)]).toEqual(['t-a']);
  });

  it('counts the messages naming the reader, for none when nobody reads', () => {
    const ana = { userId: 1, name: 'ana' };
    const named = {
      ...thread('n', 'hero', 'open'),
      messages: [
        { id: 'n-1', author: ana, at: 1, body: '@Bruno', mentions: [{ userId: 2, name: 'Bruno' }] },
        { id: 'n-2', author: ana, at: 2, body: 'again @Bruno', mentions: [{ userId: 2, name: 'Bruno' }] }
      ]
    };

    expect(mentionsOfViewer([named, thread('x', 'hero', 'open')], 2)).toBe(2);
    expect(mentionsOfViewer([named], null)).toBe(0);
  });
});

describe('where a thread comes from', () => {
  const team = thread('t', 'hero', 'open');
  const onLink = { ...thread('l', 'hero', 'open'), visibility: 'shared' as const, linkId: 'l1' };

  it('is everyone’s, the team’s alone, or one review link’s', () => {
    expect([team, onLink].filter(each => isFromSource(each, 'all'))).toEqual([team, onLink]);
    expect([team, onLink].filter(each => isFromSource(each, 'team'))).toEqual([team]);
    expect([team, onLink].filter(each => isFromSource(each, 'l1'))).toEqual([onLink]);
    expect([team, onLink].filter(each => isFromSource(each, 'l2'))).toEqual([]);
  });
});

describe('who set a thread’s status', () => {
  it('is the person, or the agent for the member it writes for', () => {
    expect(statusSetterOf({ statusBy: { userId: 1, name: 'Ana' } })).toBe('Ana');
    expect(statusSetterOf({ statusBy: { userId: 1, name: 'Ana' }, statusClient: 'Claude Code' })).toContain(
      'Claude Code'
    );
    expect(statusSetterOf({})).toBe('Someone');
  });
});

describe('a person named in a message', () => {
  const ana = { userId: 1, name: 'Ana' };
  const bruno = { userId: 2, name: 'Bruno' };

  it('has what waits on them counted: open threads given to them, and naming them', () => {
    const given = { ...thread('a', 'hero', 'open'), assignee: bruno };
    const naming = {
      ...thread('n', 'hero', 'in-progress'),
      messages: [{ id: 'n-1', author: ana, at: 1, body: '@Bruno', mentions: [bruno] }]
    };
    const done = { ...given, id: 'd', status: 'resolved' as const };

    expect(personLoad([given, naming, done], 2)).toEqual({ assigned: 1, mentioned: 1 });
    expect(personLoad([given, naming], null)).toEqual({ assigned: 0, mentioned: 0 });
  });

  it('opens their card under the mention, kept inside the window', () => {
    expect(mentionCardPlace({ left: 100, bottom: 50 }, 1000)).toEqual({ top: 56, left: 100 });
    expect(mentionCardPlace({ left: 950, bottom: 50 }, 1000).left).toBeLessThanOrEqual(1000 - 224);
  });
});

describe('where a pin stands', () => {
  const view = { scrollX: 0, scrollY: 0, innerWidth: 1000 };

  it('is the element’s top right corner, kept inside the canvas for one as wide as the page', () => {
    expect(pinCorner({ ...view, x: 100, y: 200, width: 300, height: 50 })).toEqual({ x: 400, y: 200 });
    expect(pinCorner({ ...view, x: 0, y: 0, width: 1000, height: 3000 })).toEqual({ x: 980, y: 18 });
  });

  it('stays at the top while its element is in view as the page scrolls, and leaves with it', () => {
    const page = { ...view, x: 0, y: 0, width: 1000, height: 3000, scrollY: 1200 };

    expect(pinCorner(page).y).toBe(1218);
    expect(pinCorner({ ...view, x: 0, y: 100, width: 200, height: 50, scrollY: 1200 }).y).toBe(100);
  });
});
