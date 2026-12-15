/**
 * What tells the team what happened on its spaces: the builder's inbox, mail, a space's Slack channel, its webhooks and
 * a digest — all fed by the same events, each person choosing what reaches them by mail and how often the digest comes.
 */

/** What lands in a person's inbox, and may be mailed to them. */
export type NotificationKind =
  | 'mention'
  | 'assigned'
  | 'review-requested'
  | 'review-approved'
  | 'review-changes'
  | 'review-rejected'
  | 'published'
  | 'followed-change'
  | 'branch-behind';

export const NOTIFICATION_KINDS: readonly NotificationKind[] = [
  'mention',
  'assigned',
  'review-requested',
  'review-approved',
  'review-changes',
  'review-rejected',
  'published',
  'followed-change',
  'branch-behind'
];

export const isNotificationKind = (value: unknown): value is NotificationKind =>
  NOTIFICATION_KINDS.some(kind => kind === value);

/** Where an inbox item takes its reader: a panel, and what to bring forward in it. */
export type NotificationLink = {
  panel: 'comments' | 'reviews' | 'activity' | 'publish' | 'branches';
  threadId?: string;
  reviewId?: string;
  elementId?: string;
  /**
   * The branch (of `main`) what it is about is on, by name: a thread of a branch is opened there, never looked for on
   * the draft. None, the draft's.
   */
  branch?: string;
};

export type InboxItem = {
  id: string;
  spaceId: number;
  spaceName: string;
  kind: NotificationKind;
  /** Said whole: `@ana mentioned you on “Hero”`. */
  title: string;
  /** What was said, quoted short. */
  excerpt?: string;
  link: NotificationLink;
  /** Milliseconds. */
  at: number;
  read: boolean;
};

/** How often a person's digest comes: every morning, Monday mornings, or never. */
export type DigestFrequency = 'daily' | 'weekly' | 'never';

export const DIGEST_FREQUENCIES: readonly DigestFrequency[] = ['daily', 'weekly', 'never'];

export const isDigestFrequency = (value: unknown): value is DigestFrequency =>
  DIGEST_FREQUENCIES.some(frequency => frequency === value);

/** A person's choices: which kinds are mailed to them, how often the digest comes, and the clock it comes by. */
export type NotificationPrefs = {
  email: Record<NotificationKind, boolean>;
  digest: DigestFrequency;
  /** An IANA zone (`Europe/Madrid`): the digest comes at 8:00 there. */
  timeZone: string;
  /**
   * The person's Slack member ID (`U0123ABCD`, in Slack: their profile → ⋮ → Copy member ID): a space's Slack channel
   * mentions them with it — `<@U0123ABCD>`, which Slack notifies — on what concerns them. Without it they are named in
   * plain words, which Slack does not notify.
   */
  slackId?: string;
};

/** A Slack member ID: a user's (`U…`) or an Enterprise Grid one's (`W…`). */
export const SLACK_MEMBER_ID = /^[UW][A-Z0-9]{6,20}$/;

export const isSlackMemberId = (value: unknown): value is string =>
  typeof value === 'string' && SLACK_MEMBER_ID.test(value);

/** What a person follows or has muted: a whole space, a page of it, or one element. */
export type FollowTarget = { kind: 'space' } | { kind: 'page'; id: string } | { kind: 'element'; id: string };

export type FollowMode = 'follow' | 'mute';

export type Follow = { target: FollowTarget; mode: FollowMode };

/** What a space's webhooks and its Slack channel may be told of. */
export type SpaceEventKind =
  | 'comment.opened'
  | 'comment.replied'
  | 'comment.resolved'
  | 'review.requested'
  | 'review.approved'
  | 'review.changes_requested'
  | 'review.rejected'
  | 'release.published'
  | 'release.rolled_back';

export const SPACE_EVENT_KINDS: readonly SpaceEventKind[] = [
  'comment.opened',
  'comment.replied',
  'comment.resolved',
  'review.requested',
  'review.approved',
  'review.changes_requested',
  'review.rejected',
  'release.published',
  'release.rolled_back'
];

export const isSpaceEventKind = (value: unknown): value is SpaceEventKind =>
  SPACE_EVENT_KINDS.some(kind => kind === value);

/** A URL a space's events are sent to, signed — its secret shown once, as it is made or turned. */
export type SpaceWebhook = {
  id: string;
  url: string;
  events: SpaceEventKind[];
  enabled: boolean;
  /** Milliseconds. */
  createdAt: number;
  /** How its latest delivery went: none before the first. */
  lastDelivery?: { at: number; ok: boolean; status?: number; error?: string };
};

/** One send of an event to a webhook, and how it went. */
export type WebhookDelivery = {
  id: string;
  /** What was sent: an event, or the test a person asked for (`ping`). */
  event: SpaceEventKind | 'ping';
  status: 'pending' | 'delivered' | 'failed';
  attempts: number;
  /** The answer's status code, or what kept it from answering. */
  lastStatus?: number;
  lastError?: string;
  at: number;
  /** When it is tried again, while pending. */
  nextAt?: number;
};

/** A space's Slack channel: an incoming webhook's address, and what is posted there. */
export type SpaceSlack = { url: string; events: SpaceEventKind[] };

/** How the team works on a space, over the last 30 days: what the digest and the space say. */
export type TeamMetrics = {
  /** Hours from a thread opened to resolved, on average; none when no thread was resolved. */
  resolveHours: number | null;
  /** How many resolved threads the average is of. */
  resolvedThreads: number;
  /** The pages with open threads, most first. */
  openByPage: { pageId: string; open: number }[];
  /** Threads an agent wrote in or made changes for. */
  agentThreads: number;
  /** Hours from a review asked to approved, on average; none when none was approved. */
  reviewHours: number | null;
  /** How many approved reviews the average is of. */
  approvedReviews: number;
};
