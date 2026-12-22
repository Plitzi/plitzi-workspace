import { createContext } from 'react';

import type { DisplayMode } from '@plitzi/sdk-shared';
import type { CompareChanges, CompareView, RevealRequest } from '@pmodules/Branches/components/BranchCompare/compare';
import type { CanvasZoom } from '@pmodules/Builder/helpers/canvasView';
import type { Dispatch, SetStateAction } from 'react';

/** A snapshot: of an environment, at its revision, said by its title ("Version 4 of production"). */
export type ComparedVersion = { environment: string; revision: number; title: string };

/** A snapshot set against another — the one before, what a domain serves — or, with none, against the draft. */
export type VersionComparing = { version: ComparedVersion; against?: ComparedVersion };

export type AppContextValue = {
  previewMode: boolean;
  debugMode: boolean;
  setPreviewMode: Dispatch<SetStateAction<boolean>>;
  /** The branch the preview sets against the draft in the canvas's place: none while it shows the page. */
  comparing?: string;
  /** Compares `branch` with the draft in the preview — opening the preview — or, with none, shows the page again. */
  compareBranch: (branch?: string) => void;
  /** The snapshot the preview sets against the draft or another snapshot instead of a branch: one comparison at a time. */
  comparingVersion?: VersionComparing;
  /** Compares a snapshot in the preview, as a branch is — opening the preview — or, with none, shows the page again. */
  compareVersion: (comparing?: VersionComparing) => void;
  /** How the comparison is looked at — set in the preview's panel, drawn in the canvas's place. */
  compareView: CompareView;
  setCompareView: (view: CompareView) => void;
  /** How many times the comparison was asked to draw both pages again: the preview's Reload and New visitor. */
  compareReloads: number;
  reloadComparison: () => void;
  /** What the branch compared changes, and which of it the pages shown have: listed in the preview's panel. */
  compareChanges?: CompareChanges;
  setCompareChanges: (changes: CompareChanges | undefined) => void;
  /** The element the preview's panel last asked the comparison to bring into view. */
  revealRequest?: RevealRequest;
  revealInComparison: (id: string) => void;
  displayBorderComponents: 'black' | 'white' | 'none';
  setDisplayBorderComponents: Dispatch<SetStateAction<'black' | 'white' | 'none'>>;
  /** The layout grid over the canvas: the columns a page is laid out on, to line an element up by eye. */
  displayGrid: boolean;
  setDisplayGrid: Dispatch<SetStateAction<boolean>>;
  /**
   * Whether the canvas plays the elements' declared motion. Still by default — what is edited is shown as it ends up,
   * rather than arriving again on every change — and played on asking.
   */
  motionPlaying: boolean;
  setMotionPlaying: Dispatch<SetStateAction<boolean>>;
  /** How many times the motion was asked to play from its start — what the canvas restarts its animations on. */
  motionReplays: number;
  /** Plays every motion on the canvas from its start, and leaves it playing. */
  replayMotion: () => void;
  /** How many times the preview's page was reloaded, as a browser's F5: what the canvas is drawn anew on. */
  pageLoads: number;
  /** Reloads the page the preview shows: its state for this visit alone emptied, what it keeps kept, drawn anew. */
  reloadPage: () => void;
  /**
   * Shows the preview's page to a new visitor: the tests it draws drawn again by their shares, nothing the page kept —
   * a first visit's — drawn anew.
   */
  newVisitor: () => void;
  /** How large the canvas is drawn: fitted to its room, or a size chosen — the person's, or whom they follow's. */
  zoom: CanvasZoom;
  /** The person's own choice, kept across visits. */
  setZoom: (zoom: CanvasZoom) => void;
  /** Draws the canvas at the zoom of whom is followed, until the person picks one: never kept as theirs. */
  followZoom: (zoom: number) => void;
  displayMode: DisplayMode;
  setDisplayMode: Dispatch<SetStateAction<DisplayMode>>;
  mobilePreview: boolean;
  setMobilePreview: Dispatch<SetStateAction<boolean>>;
  /** Where the Functions panel's TypeScript worker is served; empty when the host serves none. */
  functionsWorkerUrl: string;
  /** Where the SDK's icon sheet is served, for the canvases to link; empty when the host serves none. */
  sdkIconsStylePath: string;
  /** Where this deployment's docs are; empty when the host says none. */
  docsUrl: string;
};

const appContextDefaultValue: AppContextValue = {} as AppContextValue;

const AppContext = createContext(appContextDefaultValue);
AppContext.displayName = 'AppContext';

export default AppContext;
