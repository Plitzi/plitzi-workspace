export type GateCardProps = {
  ready: number;
  total: number;
  /** The journeys that cannot be read as written, by id: said calmly, the first one shown on asking. */
  flowsNeedLook: readonly string[];
  /** Element checks written so they cannot be read, or that do not hold. */
  checksNeedLook: number;
  onChecks: () => void;
  onShowFlow: (id: string) => void;
};

/**
 * The rule the tests are kept for, said where they are: a version and a publish wait for every flow and every element
 * check — and how many stand ready now.
 */
const GateCard = ({ ready, total, flowsNeedLook, checksNeedLook, onChecks, onShowFlow }: GateCardProps) => (
  <section
    aria-label="Before saving a version or publishing"
    className="border-ui-line bg-ui-panel flex shrink-0 flex-col gap-1 rounded-xl border px-4 py-3"
  >
    <span className="text-ui-fg text-[13px] font-semibold">Before saving a version or publishing</span>
    <span className="text-ui-fg text-sm font-medium">Every journey and every element check must pass.</span>
    <div className="flex items-baseline gap-2">
      {total > 0 && (
        <>
          <span className="text-ui-fg text-2xl leading-none font-semibold tabular-nums">{ready}</span>
          <span className="text-ui-fg-subtle text-xs">of {total} passed in their last play</span>
        </>
      )}
      {total === 0 && <span className="text-ui-fg-subtle text-xs">There are none yet, so nothing stops you.</span>}
      <button
        type="button"
        className="text-primary-text ml-auto cursor-pointer text-xs font-medium hover:underline"
        onClick={onChecks}
      >
        Element checks
      </button>
    </div>
    {flowsNeedLook.length > 0 && (
      <button
        type="button"
        className="flex cursor-pointer items-center gap-1.5 text-left text-xs text-amber-700 hover:underline dark:text-amber-300"
        onClick={() => onShowFlow(flowsNeedLook[0])}
      >
        <i className="fa-solid fa-circle-exclamation" />
        {flowsNeedLook.length === 1
          ? '1 journey needs attention'
          : `${String(flowsNeedLook.length)} journeys need attention`}{' '}
        . Show it
      </button>
    )}
    {checksNeedLook > 0 && (
      <button
        type="button"
        className="flex cursor-pointer items-center gap-1.5 text-left text-xs text-amber-700 hover:underline dark:text-amber-300"
        onClick={onChecks}
      >
        <i className="fa-solid fa-circle-exclamation" />
        {checksNeedLook === 1
          ? '1 element check needs attention'
          : `${String(checksNeedLook)} element checks need attention`}{' '}
        . See it
      </button>
    )}
  </section>
);

export default GateCard;
