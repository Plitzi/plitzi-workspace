import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import type { TSpaceServerPlays } from '@plitzi/sdk-shared/network';

export type PlanUsageProps = {
  /** The tests the space keeps now. */
  journeys: number;
  /** The month's plays on the server, as the server last said them. */
  plays?: TSpaceServerPlays;
};

/** The day the month's plays start again, as the builder writes a date (UTC). */
const dayOf = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * What the space's plan allows of its tests, and how much of it is used, in a line: those it keeps, and those played on
 * the server this month, with when they come back. Element checks, and plays in the builder, count against nothing.
 * Nothing at all where the server answers no plan (a self-hosted deployment), or the plan sets no limit.
 */
const PlanUsage = ({ journeys, plays }: PlanUsageProps) => {
  const { entitlements } = useSpaceEntitlements();
  if (!entitlements) {
    return null;
  }

  const kept = entitlements.journeysPerSpace;
  const limit = plays?.limit ?? entitlements.serverRunsPerMonth;
  const more = entitlements.moreJourneys ?? entitlements.moreServerRuns;
  if (kept === null && limit === null) {
    return null;
  }

  // A count that could not be read is said as such, never as a number nobody kept.
  const played =
    plays?.used === undefined
      ? undefined
      : plays.used === null
        ? 'the count of plays on the server could not be loaded; you can still run them'
        : `${String(plays.used)} of ${String(limit)} played on the server this month, back on ${dayOf(plays.resetsOn)}`;

  return (
    <p
      role="note"
      aria-label="Plan limits"
      title="Element checks and tests played in the builder do not count towards these limits."
      className="text-ui-fg-subtle text-xs"
    >
      {[
        `${entitlements.tierLabel} plan`,
        ...(kept === null ? [] : [`${String(journeys)} of ${String(kept)} tests`]),
        ...(limit === null || !played ? [] : [played])
      ].join(' · ')}
      {more && (
        <>
          {' · '}
          <a
            href={more.upgradeUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary-text font-medium hover:underline"
          >
            See the plans
          </a>
        </>
      )}
    </p>
  );
};

export default PlanUsage;
