import { BRANCHES_PANEL_ID } from '@pmodules/Branches/helpers';
import { ELEMENT_TOOLS_PANEL_ID } from '@pmodules/Builder/panel';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments/panel';
import { ACTIVITY_PANEL_ID } from '@pmodules/History/panel';
import { REVIEWS_PANEL_ID } from '@pmodules/Reviews/panel';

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
 * The panels of the rails by what they are for, a line between one group and the next; within a group, in the order of
 * their positions. What a page is built from, how it looks, and what helps while building it; then the whole views —
 * the space drawn, tried and proved, and what runs it, hands it over and sets it up; on the right, the selected
 * element's tools apart from the team's.
 */
export const RAIL_GROUPS: readonly (readonly string[])[] = [
  ['elements', 'layerManager', 'pages'],
  ['assets', 'variables', 'advanceStyle'],
  ['stateManager', 'usages'],
  ['map', 'sketches', 'tests'],
  ['server', 'handover', 'settings'],
  [ELEMENT_TOOLS_PANEL_ID],
  [COMMENTS_PANEL_ID, REVIEWS_PANEL_ID, BRANCHES_PANEL_ID, ACTIVITY_PANEL_ID]
];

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
  /** Whether it takes the canvas's place instead of opening beside it. */
  wholeView: boolean;
  /** What of it asks for a look, when something does. */
  attention?: string;
};

const inGroups = <T extends Pick<RailEntry, 'id'>>(entries: readonly T[]): T[][] =>
  RAIL_GROUPS.map(group => entries.filter(({ id }) => group.includes(id))).filter(group => group.length > 0);

/**
 * The rail in two, each in its groups: the panels that open beside the page, which scroll when the window is short, and
 * at the foot the whole views, always in sight.
 */
export const splitRail = <T extends Pick<RailEntry, 'id' | 'wholeView'>>(
  entries: readonly T[]
): { panels: T[][]; foot: T[][] } => ({
  panels: inGroups(entries.filter(({ wholeView }) => !wholeView)),
  foot: inGroups(entries.filter(({ wholeView }) => wholeView))
});
