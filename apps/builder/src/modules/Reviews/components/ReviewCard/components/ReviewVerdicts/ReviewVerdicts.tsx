import type { ReviewVerdictEntry } from '@plitzi/sdk-shared/reviews';

export type ReviewVerdictsProps = { verdicts: ReviewVerdictEntry[] };

const when = (at: number) =>
  new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Every verdict given on a version, in order: who, what, when and what they wrote — the sign-off as it happened. */
const ReviewVerdicts = ({ verdicts }: ReviewVerdictsProps) => (
  <ol className="flex flex-col gap-1.5">
    {verdicts.map(entry => (
      <li key={`${entry.by.name}-${String(entry.at)}`} className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5">
          <i
            className={
              entry.verdict === 'approved'
                ? 'fa-solid fa-circle-check text-emerald-600 dark:text-emerald-400'
                : 'fa-solid fa-circle-exclamation text-orange-600 dark:text-orange-400'
            }
            aria-hidden
          />
          <span className="font-medium">{entry.by.guest ? `${entry.by.name} (client)` : `@${entry.by.name}`}</span>
          <span className="text-ui-fg-subtle">{entry.verdict === 'approved' ? 'approved' : 'asked for changes'}</span>
          <span className="text-ui-fg-subtle ml-auto text-[10px]">{when(entry.at)}</span>
        </span>
        {entry.note && <span className="text-ui-fg-muted pl-5 whitespace-pre-wrap">{entry.note}</span>}
      </li>
    ))}
  </ol>
);

export default ReviewVerdicts;
