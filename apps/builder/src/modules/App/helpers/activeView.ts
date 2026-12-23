import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';

/**
 * The sidebar's open entries on each side in THIS tab — the first on the left, when it is a whole view
 * (`FULL_VIEW_IDS`), is drawn where the page's canvas is. Kept in the tab's session, under a root key of its own: kept
 * where every tab keeps its builder state, another tab opening a panel took this one's view with it — a sketch shown
 * here went back to the canvas, its icon still lit (a `storage` event names the root key alone, whatever it came from).
 */
export const TAB_PANELS_LEFT_KEY = 'builder-tab.popupsActive.left';
export const TAB_PANELS_RIGHT_KEY = 'builder-tab.popupsActive.right';

/** The open entries the last tab left on each side: what a new tab opens with, read once and never followed. */
export const LAST_PANELS_LEFT_KEY = 'builder-state.popupSidePanel.popupsActive.left';
export const LAST_PANELS_RIGHT_KEY = 'builder-state.popupSidePanel.popupsActive.right';

/** Whether a sketch is drawn where the page's canvas is, in this tab: what following a collaborator moves is then the sketch's. */
export const useInSketch = (): boolean => {
  const [left] = useStorage<string[]>(TAB_PANELS_LEFT_KEY, [], 'sessionStorage');

  return left[0] === 'sketches';
};

/** The whole views that draw no page: a device, a zoom or outlines chosen over them changed nothing one could see. */
const VIEWS_WITHOUT_CANVAS: ReadonlySet<string> = new Set(['map', 'server', 'handover', 'settings']);

/** Whether this tab shows something the canvas's controls act on: the page, a sketch, a test being run. */
export const useCanvasShown = (): boolean => {
  const [left] = useStorage<string[]>(TAB_PANELS_LEFT_KEY, [], 'sessionStorage');

  return !left[0] || !VIEWS_WITHOUT_CANVAS.has(left[0]);
};

/** Where the sketch the Sketches view shows is kept: what opens one from anywhere in the builder. */
export const SKETCH_OPEN_KEY = 'builder-state.sketches.open';
