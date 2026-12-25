import { reveal } from '@plitzi/sdk-authoring';

/** How long an element just placed is waited for: the canvas draws it after the store has it. */
const WAIT_MS = 2000;

/** Brings an element of the root open in the canvas into view, once it is drawn. */
export const showOnCanvas = (rootId: string, elementId: string): void => {
  const until = Date.now() + WAIT_MS;
  const look = (): void => {
    const canvas = document.querySelector<HTMLIFrameElement>(`#${CSS.escape(`i-builder-${rootId}`)}`);
    const node = canvas?.contentDocument?.querySelector(`[data-id="${CSS.escape(elementId)}"]`);
    if (node) {
      reveal(node);
    } else if (Date.now() < until) {
      requestAnimationFrame(look);
    }
  };
  requestAnimationFrame(look);
};
