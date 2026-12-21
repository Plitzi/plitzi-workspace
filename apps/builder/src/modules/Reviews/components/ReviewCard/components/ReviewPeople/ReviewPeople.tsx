import clsx from 'clsx';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';

export type ReviewPeopleProps = { review: VersionReview };

const SAID = {
  approved: { icon: 'fa-solid fa-circle-check', tone: 'text-emerald-600 dark:text-emerald-400', words: 'approved' },
  'changes-requested': {
    icon: 'fa-solid fa-circle-exclamation',
    tone: 'text-orange-600 dark:text-orange-400',
    words: 'asked for changes'
  },
  rejected: { icon: 'fa-solid fa-circle-xmark', tone: 'text-red-600 dark:text-red-400', words: 'rejected' },
  waiting: { icon: 'fa-regular fa-circle', tone: 'text-ui-fg-subtle', words: 'not yet' }
} as const;

const when = (at: number) =>
  new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Who was asked, and where each stands — their latest verdict and its note, or not yet — as a pull request's reviewers
 * list; a client who gave one through a review link, beside them. Read at a glance: what the review still waits for.
 */
const ReviewPeople = ({ review }: ReviewPeopleProps) => {
  const latest = new Map<string, VersionReview['verdicts'][number]>();
  for (const entry of review.verdicts) {
    latest.set(entry.by.guest ? `guest:${entry.by.name}` : `user:${String(entry.by.userId)}`, entry);
  }

  const asked = review.reviewers.map(person => ({
    key: `user:${String(person.userId)}`,
    name: `@${person.name}`,
    entry: latest.get(`user:${String(person.userId)}`)
  }));
  const others = [...latest.entries()]
    .filter(([key]) => !asked.some(person => person.key === key))
    .map(([key, entry]) => ({ key, name: entry.by.guest ? `${entry.by.name} (client)` : `@${entry.by.name}`, entry }));

  return (
    <ul className="flex flex-col gap-1.5" aria-label="Reviewers">
      {[...asked, ...others].map(person => {
        const said = SAID[person.entry?.verdict ?? 'waiting'];

        return (
          <li key={person.key} className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5">
              <i className={clsx(said.icon, said.tone, 'shrink-0')} aria-hidden />
              <span className="font-medium">{person.name}</span>
              <span className="text-ui-fg-subtle">{said.words}</span>
              {person.entry && <span className="text-ui-fg-subtle ml-auto text-[11px]">{when(person.entry.at)}</span>}
            </span>
            {person.entry?.note && (
              <span className="text-ui-fg-muted pl-5 whitespace-pre-wrap">{person.entry.note}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default ReviewPeople;
