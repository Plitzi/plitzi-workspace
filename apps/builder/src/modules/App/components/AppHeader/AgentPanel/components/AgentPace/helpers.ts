import { REPLAY_PACES_MS } from '@pmodules/Collaboration/helpers/agentReplay';

import type { ReplayPace } from '@pmodules/Collaboration/helpers/agentReplay';

/** The slider's last position: `auto` is the first (0), then each pace offered, the quickest first. */
export const LAST_PACE_POSITION = REPLAY_PACES_MS.length;

export const paceAt = (position: number): ReplayPace =>
  position <= 0 ? 'auto' : (REPLAY_PACES_MS.at(Math.min(position, LAST_PACE_POSITION) - 1) ?? 'auto');

export const positionOf = (pace: ReplayPace): number =>
  pace === 'auto' ? 0 : REPLAY_PACES_MS.findIndex(ms => ms === pace) + 1;

export const paceLabel = (pace: ReplayPace): string => (pace === 'auto' ? 'Auto' : `${String(pace)} ms`);

/** What the pace chosen does, with what a whole page — about a hundred pieces — then takes. */
export const paceSays = (pace: ReplayPace): string =>
  pace === 'auto'
    ? 'Each piece arrives at a pace set by the size of the change: a whole page in a few seconds.'
    : `Each piece arrives ${String(pace)} ms after the one before: a page of a hundred takes about ${String(Math.round(pace / 10))} s.`;
