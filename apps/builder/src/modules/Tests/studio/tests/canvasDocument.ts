/**
 * A canvas for a test: a document of an iframe's own, as the builder's is, whose nodes are of another realm — laid out,
 * as jsdom lays out nothing: everything takes room and is shown unless it is `hidden`.
 */
export const canvasDocument = (html: string): Document => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const inner = frame.contentDocument;
  const view = inner?.defaultView;
  if (!inner || !view) {
    throw new Error('jsdom gave the iframe no document');
  }

  Object.assign(view.Element.prototype, {
    checkVisibility(this: Element) {
      return this.closest('[hidden]') === null;
    },
    getBoundingClientRect: () => new DOMRect(0, 0, 100, 20)
  });
  inner.body.innerHTML = html;

  return inner;
};

export const pick = (inner: Document, selector: string): HTMLElement => {
  const found = inner.querySelector<HTMLElement>(selector);
  if (!found) {
    throw new Error(`no ${selector} in the canvas`);
  }

  return found;
};
