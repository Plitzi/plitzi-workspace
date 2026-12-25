import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { ReviewsContext } from '@pmodules/Reviews';

import InboxButton from './InboxButton';
import InboxProvider from '../../InboxProvider';

import type { InboxItem, NotificationPrefs } from '@plitzi/sdk-shared/notifications';
import type { WorkingPlaceContextValue } from '@pmodules/App/WorkingPlaceContext';
import type { CommentsContextValue } from '@pmodules/Comments/CommentsContext';
import type { ComponentProps } from 'react';

type Answer = { success: boolean; result?: unknown; error?: Error };

type Network = {
  answers: Record<string, unknown>;
  query: ReturnType<typeof vi.fn>;
  mutate: ReturnType<typeof vi.fn>;
  branch: string | undefined;
};

const network = vi.hoisted((): Network => ({ answers: {}, query: vi.fn(), mutate: vi.fn(), branch: undefined }));

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ webId: 1, mutate: network.mutate, query: network.query, place: { environment: 'main' } })
}));
vi.mock('@pmodules/Branches', async importOriginal => ({
  ...(await importOriginal<typeof import('@pmodules/Branches')>()),
  useWorkingBranch: () => network.branch
}));

const PREFS: NotificationPrefs = {
  email: {
    mention: true,
    assigned: true,
    'review-requested': true,
    'review-approved': true,
    'review-changes': true,
    'review-rejected': true,
    published: false,
    'followed-change': false,
    'branch-behind': false
  },
  digest: 'daily',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
};

const notice = (id: string, extra: Partial<InboxItem> = {}): InboxItem => ({
  id,
  spaceId: 1,
  spaceName: 'Shop',
  kind: 'mention',
  title: `Notice ${id}`,
  link: { panel: 'comments', threadId: `t-${id}` },
  at: Date.now() - Number(id) * 60_000,
  read: false,
  ...extra
});

const openPanel = vi.fn();
const go = vi.fn();
const focusOn = vi.fn();
const focusReview = vi.fn();

const inbox = (items: InboxItem[], unread = items.filter(item => !item.read).length, more = false) => {
  network.answers.Inbox = { Inbox: { items, unread, more } };
};

const draw = async () => {
  const reviews = { reviews: [], viewerId: 7, waitingForYou: 0, focusReview };
  render(
    <SidebarPanelContext value={{ openPanel }}>
      <WorkingPlaceContext value={{ go } as unknown as WorkingPlaceContextValue}>
        <CommentsContext
          value={
            {
              threads: [],
              viewer: { userId: 7, unreadMentions: new Set() },
              waitingForYou: 0,
              focusOn
            } as unknown as CommentsContextValue
          }
        >
          <ReviewsContext value={reviews as unknown as ComponentProps<typeof ReviewsContext>['value']}>
            <InboxProvider>
              <InboxButton />
            </InboxProvider>
          </ReviewsContext>
        </CommentsContext>
      </WorkingPlaceContext>
    </SidebarPanelContext>
  );
  await act(() => Promise.resolve());
};

// First in the page: the panel, drawn after it, has an Inbox tab of its own.
const bell = () => screen.getAllByRole('button', { name: /^Inbox/ })[0];
const panel = () => within(screen.getByRole('region', { name: 'Inbox' }));
const press = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
};
const openInbox = async () => {
  await draw();
  await press(bell());
};

beforeEach(() => {
  vi.clearAllMocks();
  network.branch = undefined;
  network.answers = { NotificationPrefs: { NotificationPrefs: PREFS }, SpaceFollows: { SpaceFollows: [] } };
  inbox([]);
  network.query.mockImplementation((key: string): Promise<Answer> =>
    Promise.resolve(
      key in network.answers
        ? { success: true, result: network.answers[key] }
        : { success: false, error: new Error('Down') }
    )
  );
  network.mutate.mockResolvedValue({ success: true, result: 1 });
});

describe('the inbox', () => {
  it.each<[string, () => void]>([
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['a press outside it', () => fireEvent.pointerDown(document.body)],
    ['a press in the canvas', () => fireEvent.blur(window)]
  ])('closes on %s', async (_what, leave) => {
    await openInbox();
    expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
    fireEvent.pointerDown(screen.getByText('For you'));
    expect(bell().getAttribute('aria-expanded')).toBe('true');

    leave();

    expect(screen.queryByRole('region', { name: 'Inbox' })).toBeNull();
  });

  it('counts what is unread, and marks it read as it opens it where it happened', async () => {
    inbox([notice('1'), notice('2', { read: true })]);
    await openInbox();
    expect(bell().getAttribute('title')).toBe('Inbox · 1 unread');

    await press(panel().getByText('Notice 1'));
    expect(network.mutate).toHaveBeenCalledWith('InboxMarkRead', { ids: ['1'] }, true);
    expect(openPanel).toHaveBeenCalledWith('comments');
    expect(focusOn).toHaveBeenCalledWith({ threadId: 't-1' });
    expect(bell().getAttribute('title')).toBe('Inbox');
  });

  // The API answers a field nothing was kept in as `null`: read as another place, every notice of the draft reloaded it.
  it('opens one of the draft here, its branch answered as null', async () => {
    const link = { panel: 'reviews', reviewId: 'r1', branch: null } as unknown as InboxItem['link'];
    inbox([notice('1', { link })]);
    await openInbox();
    await press(panel().getByText('Notice 1'));

    expect(go).not.toHaveBeenCalled();
    expect(focusReview).toHaveBeenCalledWith('r1');
  });

  it('goes to the branch one is on, in place', async () => {
    inbox([notice('1', { link: { panel: 'comments', threadId: 't1', branch: 'menu' } })]);
    await openInbox();
    await press(panel().getByText('Notice 1'));

    expect(go).toHaveBeenCalledWith(expect.stringContaining('branch=menu'));
    expect(openPanel).not.toHaveBeenCalled();
  });

  it('keeps as unread what the server did not mark', async () => {
    inbox([notice('1'), notice('2')]);
    await openInbox();
    network.mutate.mockResolvedValue({ success: false, error: new Error('Down') });
    await press(panel().getByRole('button', { name: 'Mark all as read' }));

    // Asked for by the person: a refusal of it is said, not only kept.
    expect(network.mutate).toHaveBeenLastCalledWith('InboxMarkRead', {}, false);
    expect(bell().getAttribute('title')).toBe('Inbox · 2 unread');

    network.mutate.mockResolvedValue({ success: true, result: 2 });
    await press(panel().getByRole('button', { name: 'Mark all as read' }));
    expect(bell().getAttribute('title')).toBe('Inbox');
  });

  it('brings older ones on asking, after those it shows', async () => {
    inbox([notice('1')], 1, true);
    await openInbox();
    inbox([notice('5', { read: true })], 1, false);
    await press(panel().getByRole('button', { name: 'Load more' }));

    expect(network.query).toHaveBeenLastCalledWith('Inbox', { after: '1' }, 'network-only', true);
    expect(panel().getAllByRole('listitem')).toHaveLength(2);
    expect(panel().queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});

describe('the notification settings', () => {
  const openSettings = async () => {
    await openInbox();
    await press(panel().getByRole('button', { name: 'Notification settings' }));
  };

  it('keep each choice as the server left it, saying what it refused', async () => {
    await openSettings();
    network.mutate.mockResolvedValue({
      success: true,
      result: { ...PREFS, email: { ...PREFS.email, published: true } }
    });
    await press(panel().getByLabelText('A space you follow is published'));
    expect(network.mutate).toHaveBeenLastCalledWith('SetNotificationPrefs', { email: { published: true } });
    expect(panel().getByLabelText<HTMLInputElement>('A space you follow is published').checked).toBe(true);

    network.mutate.mockResolvedValue({ success: true, result: { ...PREFS, digest: 'never' } });
    fireEvent.change(panel().getByLabelText('Digest of the spaces you follow'), { target: { value: 'never' } });
    await waitFor(() =>
      expect(panel().getByLabelText<HTMLSelectElement>('Digest of the spaces you follow').value).toBe('never')
    );

    network.mutate.mockResolvedValue({ success: false, error: new Error('Down') });
    const slack = panel().getByLabelText('Your Slack member ID');
    fireEvent.change(slack, { target: { value: 'nope' } });
    fireEvent.blur(slack);
    expect(await panel().findByText('Your Slack member ID could not be saved.')).toBeTruthy();
  });

  it('follow or mute the space, or leave it as it comes', async () => {
    network.answers.SpaceFollows = { SpaceFollows: [{ target: { kind: 'space' }, mode: 'mute' }] };
    await openSettings();
    const space = () => panel().getByLabelText<HTMLSelectElement>('This space');
    expect(space().value).toBe('mute');

    network.mutate.mockResolvedValue({ success: true, result: [] });
    fireEvent.change(space(), { target: { value: 'none' } });
    await waitFor(() => expect(space().value).toBe('none'));
    expect(network.mutate).toHaveBeenLastCalledWith('SpaceFollow', { kind: 'space' });
  });

  it('say they could not be read, never loading for good', async () => {
    delete network.answers.NotificationPrefs;
    await openSettings();

    expect((await panel().findByRole('alert')).textContent).toContain('Your settings could not be loaded');
  });
});
