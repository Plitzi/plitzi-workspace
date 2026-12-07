/**
 * The `<video>` a node is, from whichever document draws it: the builder's canvas is another window, whose
 * `HTMLVideoElement` is not this one's.
 */
export const videoOf = (node: HTMLElement | null): HTMLVideoElement | undefined => {
  const Video = node?.ownerDocument.defaultView?.HTMLVideoElement;

  return Video && node instanceof Video ? node : undefined;
};
