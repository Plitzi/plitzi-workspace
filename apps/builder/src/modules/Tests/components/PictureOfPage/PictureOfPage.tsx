import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { cropOf } from '../../studio/pagePicture';
import usePageHtml from '../../studio/usePageHtml';
import useThumbnail from '../../studio/useThumbnail';

import type { PagePicture } from '../../studio/pagePicture';

export type PictureOfPageProps = {
  picture: PagePicture;
  /** The room it is drawn in, in pixels. */
  width: number;
  height: number;
  /** The whole page, rather than what is around the element the step is about. */
  whole?: boolean;
  /** Once it is drawn. */
  onReady?: () => void;
};

/** Small, a picture is one image wherever it is shown, made at the largest size there is. */
const SMALL = { width: 128, height: 80 };

/** The longest the files of a page are waited for once the page itself is there. */
const FILES_MS = 400;

/** Whether a frame holds its page, whatever files of it are still to come: before, it is blank. */
const holdsPage = ({ contentDocument }: HTMLIFrameElement): boolean =>
  contentDocument?.URL === 'about:srcdoc' && contentDocument.readyState !== 'loading';

/**
 * The page as it was at a step, its element ringed: the page itself, drawn small, where nothing runs or is pressed. A
 * small one is drawn so once, and is an image of it from then on (`useThumbnail`).
 */
const PictureOfPage = ({ picture, width, height, whole = false, onReady }: PictureOfPageProps) => {
  const page = picture.kind === 'page' ? picture : undefined;
  const piece = useMemo(() => (page && !whole ? { ...cropOf(page, SMALL), ...SMALL } : undefined), [page, whole]);
  const { image, onDrawn } = useThumbnail(picture, piece);
  const html = usePageHtml(page, !image);
  const frame = useRef<HTMLIFrameElement>(null);
  const settled = useRef<string>(undefined);

  /** Drawn: put where the page was scrolled first, so it is never seen elsewhere. */
  const settle = useCallback(() => {
    if (page) {
      settled.current = html;
      frame.current?.contentWindow?.scrollTo({ ...page.scroll, behavior: 'instant' });
      onReady?.();
    }
  }, [html, onReady, page]);

  const handleLoad = useCallback(() => {
    settle();
    if (frame.current) {
      onDrawn(frame.current);
    }
  }, [onDrawn, settle]);

  useEffect(() => {
    if (html === undefined || settled.current === html) {
      return undefined;
    }

    // One file slow to arrive holds back none of the page; a page not there yet is waited for, blank as it is.
    const late = setInterval(() => {
      if (settled.current === html) {
        clearInterval(late);
      } else if (frame.current && holdsPage(frame.current)) {
        settle();
      }
    }, FILES_MS);

    return () => clearInterval(late);
  }, [html, settle]);

  if (!page) {
    return (
      <span className="block overflow-hidden" style={{ width, height }}>
        <img
          src={picture.kind === 'image' ? picture.src : undefined}
          alt=""
          onLoad={onReady}
          className={clsx('block h-full w-full object-top', { 'object-contain': whole, 'object-cover': !whole })}
        />
      </span>
    );
  }

  const left = piece?.left ?? 0;
  const top = piece?.top ?? 0;
  const scale = piece
    ? piece.scale * Math.max(width / SMALL.width, height / SMALL.height)
    : Math.min(width / page.width, height / page.height);
  const { spot, tone } = page;

  return (
    <span className="relative block overflow-hidden" style={{ width, height }}>
      {image && (
        <img
          src={image}
          alt=""
          decoding="sync"
          data-test-thumbnail=""
          className="block h-full w-full object-cover object-top-left"
          onLoad={onReady}
        />
      )}
      {!image && html !== undefined && (
        <iframe
          ref={frame}
          aria-hidden
          tabIndex={-1}
          title="The page at this step"
          data-test-picture=""
          loading="lazy"
          sandbox="allow-same-origin"
          srcDoc={html}
          className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left border-0"
          style={{
            width: page.width,
            height: page.height,
            transform: `scale(${String(scale)}) translate(${String(-left)}px, ${String(-top)}px)`
          }}
          onLoad={handleLoad}
        />
      )}
      {spot && (
        <span
          className={clsx('pointer-events-none absolute rounded-md border-2', {
            'border-primary-500 ring-primary-500/30 ring-3': tone === 'act',
            'border-emerald-500 ring-3 ring-emerald-500/30': tone === 'check',
            'border-red-500 ring-3 ring-red-500/30': tone === 'failed'
          })}
          style={{
            left: (spot.left - left) * scale - 3,
            top: (spot.top - top) * scale - 3,
            width: spot.width * scale + 6,
            height: spot.height * scale + 6
          }}
        />
      )}
    </span>
  );
};

export default PictureOfPage;
