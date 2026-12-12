import clsx from 'clsx';

export type MetricTileProps = {
  icon: string;
  label: string;
  /** The number, said in its unit; none when there is nothing yet to measure. */
  value?: string;
  /** Under the number: what it is (`on average`), or why there is none. */
  hint: string;
};

/** One of the team's numbers: what it measures, the number large, and a line that says how to read it. */
const MetricTile = ({ icon, label, value, hint }: MetricTileProps) => (
  <div className="border-ui-line bg-ui-panel flex min-w-0 flex-col gap-1 rounded-lg border p-2.5">
    <dt className="text-ui-fg-muted flex items-center gap-1.5 text-[11px]">
      <i className={clsx(icon, 'text-ui-fg-subtle text-[10px]')} aria-hidden />
      <span className="truncate">{label}</span>
    </dt>
    <dd className="flex flex-col gap-0.5">
      <span
        className={clsx('text-base leading-6 font-semibold tabular-nums', value ? 'text-ui-fg' : 'text-ui-fg-subtle')}
      >
        {value ?? '—'}
      </span>
      <span className="text-ui-fg-subtle text-[11px] leading-4">{hint}</span>
    </dd>
  </div>
);

export default MetricTile;
