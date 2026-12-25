import { PANEL_IDS, PANELS } from '../../panels';

import type { PanelId } from '../../panels';
import type { ReactNode } from 'react';

/**
 * What the kept width of a side counts for its rail, in pixels: the rail with its names (`w-18`), a press of 60 px with
 * 6 px on either side. Under 1440 px the rail is its icons alone (`w-12`) and what it gives back is the canvas's: a
 * panel keeps its size.
 */
export const RAIL_WIDTH = 72;

/** The least a panel can be read at: under it columns print over each other and tabs lose their names. */
export const PANEL_MIN_WIDTH = 260;

export type RailEntry = {
  id: PanelId;
  icon: ReactNode;
  /** The word under its icon. */
  word: string;
  /** Its accessible name. */
  name: string;
  active: boolean;
  /** What of it asks for a look, when something does. */
  attention?: string;
};

const GROUPS = [...new Set(PANEL_IDS.map(id => PANELS[id].group))];

const inGroups = <T extends Pick<RailEntry, 'id'>>(entries: readonly T[]): T[][] =>
  GROUPS.map(group => entries.filter(({ id }) => PANELS[id].group === group)).filter(entries => entries.length > 0);

/**
 * The rail in two, each in its groups: the panels that open beside the page, which scroll when the window is short, and
 * at the foot the whole views, always in sight.
 */
export const splitRail = <T extends Pick<RailEntry, 'id'>>(entries: readonly T[]): { panels: T[][]; foot: T[][] } => ({
  panels: inGroups(entries.filter(({ id }) => !PANELS[id].wholeView)),
  foot: inGroups(entries.filter(({ id }) => PANELS[id].wholeView))
});
