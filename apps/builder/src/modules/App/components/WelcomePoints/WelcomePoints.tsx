export type WelcomePoint = { icon: string; title: string; text: string };

export type WelcomePointsProps = { points: readonly WelcomePoint[] };

/** What an empty view is good for, in a few cards under its `EmptyState`. */
const WelcomePoints = ({ points }: WelcomePointsProps) => (
  <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
    {points.map(point => (
      <div key={point.title} className="border-ui-line flex flex-col gap-1.5 rounded-lg border p-3">
        <i className={`fa-solid ${point.icon} text-ui-fg-subtle text-xs`} aria-hidden />
        <span className="text-ui-fg text-xs font-semibold">{point.title}</span>
        <span className="text-ui-fg-muted text-xs leading-relaxed">{point.text}</span>
      </div>
    ))}
  </div>
);

export default WelcomePoints;
