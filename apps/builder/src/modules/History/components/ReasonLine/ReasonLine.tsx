export type ReasonLineProps = {
  /** Why, in a line, as its author said it. */
  reason: string;
};

/** Why a change was made or a version went out, quoted as its author said it — an agent, what the person asked it for. */
const ReasonLine = ({ reason }: ReasonLineProps) => (
  <span className="text-ui-fg-muted flex min-w-0 items-baseline gap-1.5 text-xs italic">
    <i className="fa-solid fa-quote-left w-3 shrink-0 text-center text-[10px] not-italic" aria-hidden />
    <span className="min-w-0 break-words" title="Why, as its author said it">
      {reason}
    </span>
  </span>
);

export default ReasonLine;
