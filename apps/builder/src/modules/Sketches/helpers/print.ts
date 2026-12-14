import type { SketchDrawing } from './api';

const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/**
 * The print view of a sketch's pages: each drawn in a frame of its own size, a sheet each, in their order — what the
 * browser prints or saves as a PDF. Written into a window opened beforehand, in the click, so it is not blocked.
 */
export const writePrintView = (target: Window, title: string, drawings: readonly SketchDrawing[]): void => {
  const frames = drawings
    .map(
      drawing =>
        `<iframe src="${escapeAttribute(drawing.url)}" style="width:${String(drawing.width)}px;height:${String(drawing.height)}px"></iframe>`
    )
    .join('');
  // The sheets take each page's size: one page of the PDF per page of the sketch.
  const sizes = drawings
    .map(
      (drawing, index) =>
        `iframe:nth-of-type(${String(index + 1)}){page:p${String(index)}}@page p${String(index)}{size:${String(drawing.width)}px ${String(drawing.height)}px;margin:0}`
    )
    .join('');
  target.document.open();
  target.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeAttribute(title)}</title><style>body{margin:0}iframe{display:block;border:0;break-after:page}${sizes}</style></head><body>${frames}<script>let left=${String(drawings.length)};for(const f of document.querySelectorAll('iframe')){f.addEventListener('load',()=>{left-=1;if(left===0){setTimeout(()=>print(),800)}})}</script></body></html>`
  );
  target.document.close();
};
