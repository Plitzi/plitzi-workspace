import CanvasPane from '../CanvasPane';

export type OffstageCanvasProps = { externalStyle: string };

/**
 * The page the tests of the list are played on, out of sight behind it: as large as it is beside a test open, so that
 * it is laid out and pressed as there, and what it shows is each row's picture. Seen by nobody, it is unseen — not
 * hidden: a page not drawn has no boxes to press.
 */
const OffstageCanvas = ({ externalStyle }: OffstageCanvasProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-1 flex opacity-0" data-offstage-canvas="">
    <CanvasPane externalStyle={externalStyle} />
  </div>
);

export default OffstageCanvas;
