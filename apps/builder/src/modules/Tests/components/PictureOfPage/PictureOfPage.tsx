import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import { cropOf } from '../../studio/pagePicture';

import type { PagePicture } from '../../studio/pagePicture';
import type { SyntheticEvent } from 'react';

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

/** Still: what moves in stands where it ends. */
const STILL =
  '<style>*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}html{overflow:hidden!important}</style>';

/** The page as it was at a step, its element ringed: the page itself, drawn small, where nothing runs or is pressed. */
const PictureOfPage = ({ picture, width, height, whole = false, onReady }: PictureOfPageProps) => {
  const page = picture.kind === 'page' ? picture : undefined;
  const html = useMemo(() => page && `${page.head}${STILL}${page.body}`, [page]);

  const handleLoad = useCallback(
    (event: SyntheticEvent<HTMLIFrameElement>) => {
      if (page) {
        event.currentTarget.contentWindow?.scrollTo({ ...page.scroll, behavior: 'instant' });
      }

      onReady?.();
    },
    [onReady, page]
  );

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

  const { scale, left, top } = whole
    ? { scale: Math.min(width / page.width, height / page.height), left: 0, top: 0 }
    : cropOf(page, { width, height });
  const { spot, tone } = page;

  return (
    <span className="relative block overflow-hidden" style={{ width, height }}>
      <iframe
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
