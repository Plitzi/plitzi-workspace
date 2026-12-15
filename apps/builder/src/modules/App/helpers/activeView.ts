import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';

/**
 * Where the sidebar's open entries on the left are kept: the first, when it is a whole view (`FULL_VIEW_IDS`), is
 * drawn where the page's canvas is.
 */
export const POPUPS_ACTIVE_LEFT_KEY = 'builder-state.popupSidePanel.popupsActive.left';

/** Whether a sketch is drawn where the page's canvas is: what following a collaborator moves is then the sketch's. */
export const useInSketch = (): boolean => {
  const [left] = useStorage<string[]>(POPUPS_ACTIVE_LEFT_KEY, []);

  return left[0] === 'sketches';
};

/** Where the sketch the Sketches view shows is kept: what opens one from anywhere in the builder. */
export const SKETCH_OPEN_KEY = 'builder-state.sketches.open';
