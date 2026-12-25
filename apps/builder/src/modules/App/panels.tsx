import Variable from '@plitzi/plitzi-ui/icons/Variable';

import type { ReactNode } from 'react';

/** What a panel of the sidebar is. What it draws is apart (`panelPopups`, `AppContainer`): this is read everywhere. */
export type PanelFacts = {
  title: string;
  icon: ReactNode;
  side: 'left' | 'right';
  /** Panels of one group are together on the rail, a line between one group and the next. */
  group: 'build' | 'look' | 'help' | 'space' | 'run' | 'element' | 'team';
  /** The word under its icon where the title is longer than a line of the rail: always a word of its name. */
  word?: string;
  /** What it is called for a reader and in its tooltip, where the title does not say the whole of it. */
  name?: string;
  /** The space permission it is for: a role that does not allow it is not offered the panel. None: whoever may view. */
  needs?: 'spaceUpdate' | 'spaceContent' | 'spaceManage';
  /** Whether a link may open the builder at it (`?panel=<id>`): a mail's, the console's. */
  linkable?: true;
  /**
   * Set where it takes the canvas's place instead of opening beside it: whether what it draws there is a canvas too,
   * which a device, a zoom or outlines act on.
   */
  wholeView?: { canvas: boolean };
  /** `false` for one that cannot be made a window. */
  floats?: false;
  size?: 'custom';
};

const glyph = (className: string): ReactNode => <i className={className} aria-hidden />;

/** Every panel, in the order of the rails. One added here is asked for what it draws, and nothing else names its id wrong. */
const panels = {
  elements: { title: 'Elements', icon: glyph('fa-solid fa-plus'), side: 'left', group: 'build', needs: 'spaceUpdate' },
  layerManager: { title: 'Layers', icon: glyph('fa-solid fa-layer-group'), side: 'left', group: 'build' },
  pages: { title: 'Pages', icon: glyph('fas fa-file'), side: 'left', group: 'build', floats: false },
  assets: { title: 'Assets', icon: glyph('fa-solid fa-image'), side: 'left', group: 'look', needs: 'spaceContent' },
  variables: {
    title: 'Variables',
    name: 'Variables and Feature flags',
    icon: <Variable />,
    side: 'left',
    group: 'look',
    needs: 'spaceUpdate'
  },
  advanceStyle: {
    title: 'Custom CSS',
    word: 'CSS',
    icon: glyph('fa-solid fa-code'),
    side: 'left',
    group: 'look',
    needs: 'spaceUpdate',
    size: 'custom'
  },
  // The page seen as a case: its state, its visitor, its address — a scenario played, never saved.
  stateManager: {
    title: 'State',
    icon: glyph('fa-solid fa-masks-theater'),
    side: 'left',
    group: 'help',
    needs: 'spaceUpdate',
    size: 'custom'
  },
  usages: { title: 'Usages', icon: glyph('fa-solid fa-arrows-to-dot'), side: 'left', group: 'help' },
  // The space as a map: its pages, what they run, what runs alone and what it all reaches.
  map: { title: 'Map', icon: glyph('fa-solid fa-map'), side: 'left', group: 'space', wholeView: { canvas: false } },
  // Sketching changes nothing of the space, but what it is for is changing it: whoever may design it.
  sketches: {
    title: 'Sketches',
    icon: glyph('fa-solid fa-pen-ruler'),
    side: 'left',
    group: 'space',
    needs: 'spaceUpdate',
    wholeView: { canvas: true }
  },
  // Writing what the space must do is editing it: a test is part of its document.
  tests: {
    title: 'Tests',
    icon: glyph('fa-solid fa-vial'),
    side: 'left',
    group: 'space',
    needs: 'spaceUpdate',
    wholeView: { canvas: true }
  },
  // Its data is the content's; the rest of it says what each section needs (`ContainerServer`).
  server: {
    title: 'Server',
    icon: glyph('fa-solid fa-server'),
    side: 'left',
    group: 'run',
    needs: 'spaceContent',
    linkable: true,
    wholeView: { canvas: false }
  },
  // Handing a project over is the team's: whoever designs it.
  handover: {
    title: 'Handover',
    icon: glyph('fa-solid fa-handshake'),
    side: 'left',
    group: 'run',
    needs: 'spaceUpdate',
    wholeView: { canvas: false }
  },
  settings: {
    title: 'Settings',
    icon: glyph('fas fa-cog'),
    side: 'left',
    group: 'run',
    needs: 'spaceManage',
    linkable: true,
    wholeView: { canvas: false }
  },
  // The selected element's tools: whatever asks for an element's settings opens it.
  'element-tools': { title: 'Tools', icon: glyph('fa-solid fa-sliders'), side: 'right', group: 'element' },
  // What the team says about the design, pinned to its elements: written and read by whoever may view the space.
  comments: {
    title: 'Comments',
    icon: glyph('fa-regular fa-comment'),
    side: 'right',
    group: 'team',
    linkable: true
  },
  // Versions put to review before they are published: asked by who designs, decided by who may publish.
  reviews: {
    title: 'Reviews',
    icon: glyph('fa-solid fa-clipboard-check'),
    side: 'right',
    group: 'team',
    linkable: true
  },
  // Copies of the draft worked on apart, reviewed and merged.
  branches: {
    title: 'Branches',
    icon: glyph('fa-solid fa-code-branch'),
    side: 'right',
    group: 'team',
    linkable: true
  },
  // Who changed what, what went out and what failed.
  activity: {
    title: 'Activity',
    icon: glyph('fa-solid fa-clock-rotate-left'),
    side: 'right',
    group: 'team',
    linkable: true
  }
} as const satisfies Record<string, PanelFacts>;

export type PanelId = keyof typeof panels;

/** The panels that take the canvas's place. */
export type FullViewId = {
  [Id in PanelId]: (typeof panels)[Id] extends { wholeView: unknown } ? Id : never;
}[PanelId];

/** The panels that open beside the page. */
export type SidePanelId = Exclude<PanelId, FullViewId>;

export const PANELS: Readonly<Record<PanelId, PanelFacts>> = panels;

/** Whether it names a panel there is: what the browser kept or an address asks for may be an older builder's. */
export const isPanelId = (id: string | null | undefined): id is PanelId =>
  id !== null && id !== undefined && Object.hasOwn(panels, id);

export const isFullViewId = (id: string | undefined): id is FullViewId =>
  isPanelId(id) && PANELS[id].wholeView !== undefined;

/** Every panel's id, in the order of the rails. */
export const PANEL_IDS: readonly PanelId[] = Object.keys(panels).filter(isPanelId);
