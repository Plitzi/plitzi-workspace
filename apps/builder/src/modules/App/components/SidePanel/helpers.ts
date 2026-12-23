import type { ReactNode } from 'react';

/**
 * What the kept width of a side counts for its rail, in pixels: the rail with its names (`w-18`), a press of 60 px with
 * 6 px on either side. Under 1440 px the rail is its icons alone (`w-12`) and what it gives back is the canvas's: a
 * panel keeps its size.
 */
export const RAIL_WIDTH = 72;

/** The least a panel can be read at: under it columns print over each other and tabs lose their names. */
export const PANEL_MIN_WIDTH = 260;

/**
 * The panels a line is drawn before: each side in groups of what they are for — on the left what the space is built
 * from, how it looks, what it holds seen whole, and what proves and runs it; on the right the selected element's tools
 * apart from the team's.
 */
export const RAIL_SEPARATORS: ReadonlySet<string> = new Set(['assets', 'map', 'stateManager', 'comments']);

/** What stays at the foot of the rail, in sight however short the window is. */
export const RAIL_FOOT: ReadonlySet<string> = new Set(['settings']);

/** The word under an icon where the panel's title is longer than a line of the rail: always a word of its name. */
export const RAIL_LABELS: Readonly<Partial<Record<string, string>>> = {
  advanceStyle: 'CSS'
};

/** What a panel is called for a reader and in its tooltip, where its title does not say the whole of it. */
export const RAIL_NAMES: Readonly<Partial<Record<string, string>>> = { variables: 'Variables and Feature flags' };

export type RailEntry = {
  id: string;
  icon: ReactNode;
  /** The word under its icon. */
  label: string;
  /** Its accessible name. */
  name: string;
  active: boolean;
  /** What of it asks for a look, when something does. */
  attention?: string;
};

/** The rail in two: what scrolls when the window is short, and what stays at its foot. */
export const splitRail = <T extends Pick<RailEntry, 'id'>>(entries: readonly T[]): { panels: T[]; foot: T[] } => ({
  panels: entries.filter(({ id }) => !RAIL_FOOT.has(id)),
  foot: entries.filter(({ id }) => RAIL_FOOT.has(id))
});
