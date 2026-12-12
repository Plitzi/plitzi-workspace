import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { EMBED_SOURCE } from '@plitzi/sdk-shared/embed';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { branchPageUrl, COMPARE_DEVICES, COMPARE_MODES, frameScrollOf, levelStep, scaleToFit } from './compare';
import BranchPill from '../BranchPill';

import type { CompareDevice, CompareMode, CompareSide, Leveling } from './compare';
import type { LaneTone } from '../../helpers';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type BranchCompareProps = {
  branch: string;
  tone: LaneTone;
  /** The branch's preview address: what it is drawn from. */
  previewUrl: string;
  /** The page compared first: the one open in the canvas. */
  path: string;
  permanentUrl: unknown;
  onClose: () => void;
};

/** Room for the name above each, side by side. */
const LABEL = 26;
const GAP = 12;

/**
 * The draft and a branch, each as a visitor gets it, set against each other to see what the branch changes — the
 * subtle too: side by side, one over the other split by a slider, or subtracted (what is the same goes black). Both are
 * drawn at the device's own width and scaled down to fit; scrolled together, each page telling where it is and the
 * other asked to come level (`useEmbedHost`). Over the whole builder; Esc closes it.
 */
const BranchCompare = ({ branch, tone, previewUrl, path, permanentUrl, onClose }: BranchCompareProps) => {
  const { server } = useBuilderNetwork();
  const [mode, setMode] = useState<CompareMode>('side');
  const [device, setDevice] = useState<CompareDevice>('desktop');
  const [together, setTogether] = useState(true);
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [paths, setPaths] = useState<Record<CompareSide, string>>({ draft: path, branch: path });
  // Which page each says it shows: they part when a link is followed in one.
  const [shown, setShown] = useState<Partial<Record<CompareSide, string>>>({});
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frames = useRef<Partial<Record<CompareSide, HTMLIFrameElement | null>>>({});
  const leveling = useRef<Leveling>({});

  const urls: Record<CompareSide, string> = {
    draft: siteAddressOf(permanentUrl, server.spacesDomain, paths.draft === '/' ? '' : paths.draft),
    branch: branchPageUrl(previewUrl, paths.branch)
  };
  const draftOrigin = new URL(urls.draft).origin;
  const branchOrigin = new URL(urls.branch).origin;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return undefined;
    }

    const observer = new ResizeObserver(([entry]) =>
      setRoom({ width: entry.contentRect.width, height: entry.contentRect.height })
    );
    observer.observe(stage);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // What each frame says — only the frame itself, from the address it was opened at — and the other brought level.
  useEffect(() => {
    const origins: Record<CompareSide, string> = { draft: draftOrigin, branch: branchOrigin };
    const handleMessage = (event: MessageEvent) => {
      const side = (['draft', 'branch'] as const).find(each => frames.current[each]?.contentWindow === event.source);
      const scroll = side && event.origin === origins[side] ? frameScrollOf(event.data) : undefined;
      if (!side || !scroll) {
        return;
      }

      setShown(previous => (previous[side] === scroll.path ? previous : { ...previous, [side]: scroll.path }));
      if (!together) {
        return;
      }

      const step = levelStep(leveling.current, side, scroll.top, Date.now());
      leveling.current = step.leveling;
      if (step.follow) {
        frames.current[step.follow.side]?.contentWindow?.postMessage(
          { source: EMBED_SOURCE, type: 'scroll-to', top: step.follow.top },
          origins[step.follow.side]
        );
      }
    };
    window.addEventListener('message', handleMessage);

    return () => window.removeEventListener('message', handleMessage);
  }, [branchOrigin, draftOrigin, together]);

  const handleDraftFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frames.current.draft = frame;
  }, []);

  const handleBranchFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frames.current.branch = frame;
  }, []);

  const handleTogether = useCallback(() => setTogether(previous => !previous), []);

  const handleAlign = useCallback(() => {
    if (shown.draft) {
      setPaths(previous => ({ ...previous, branch: shown.draft ?? previous.branch }));
    }
  }, [shown.draft]);

  const width = COMPARE_DEVICES.find(each => each.id === device)?.width ?? 1440;
  const side = mode === 'side';
  const column = side ? (room.width - GAP) / 2 : room.width;
  const scale = scaleToFit(column, width);
  const shownWidth = width * scale;
  const top = side ? LABEL : 0;
  const height = Math.max(room.height - top, 0);
  const lefts: Record<CompareSide, number> = side
    ? { draft: (column - shownWidth) / 2, branch: column + GAP + (column - shownWidth) / 2 }
    : { draft: (room.width - shownWidth) / 2, branch: (room.width - shownWidth) / 2 };

  const handleDragStart = useCallback((event: ReactPointerEvent) => {
    event.preventDefault();
    setDragging(true);
  }, []);

  const handleDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - box.left - lefts.branch;
      setSplit(Math.min(Math.max((x / shownWidth) * 100, 0), 100));
    },
    [lefts.branch, shownWidth]
  );

  const handleDragEnd = useCallback(() => setDragging(false), []);

  const parted = shown.draft !== undefined && shown.branch !== undefined && shown.draft !== shown.branch;

  const frameBox = (which: CompareSide) => ({
    left: lefts[which],
    top,
    width: shownWidth,
    height
  });
  const frameStyle = { width, height: height / scale, transform: `scale(${String(scale)})`, transformOrigin: '0 0' };

  return createPortal(
    <section
      role="dialog"
      aria-modal="true"
      aria-label={`${branch} compared with the draft`}
      className="bg-ui-panel text-ui-fg fixed inset-0 z-[1000] flex flex-col text-xs"
    >
      <header className="border-ui-line bg-ui-raised flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          <i className="fa-solid fa-code-compare text-ui-fg-subtle" aria-hidden />
          The draft
          <span className="text-ui-fg-subtle">vs</span>
          <BranchPill name={branch} tone={tone} />
        </span>
        <ViewTabs label="Compare as" size="xs" tabs={COMPARE_MODES} selected={mode} onSelect={setMode} />
        <ViewTabs label="Device" size="xs" tabs={COMPARE_DEVICES} selected={device} onSelect={setDevice} />
        <label className="text-ui-fg-muted flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={together} onChange={handleTogether} />
          Scroll together
        </label>
        <span className="text-ui-fg-subtle grow text-right">
          {mode === 'slider' && 'Left of the line the draft, right of it the branch: drag the line.'}
          {mode === 'difference' && 'What is the same goes black: only what the branch changes shows.'}
        </span>
        <button
          type="button"
          className="text-ui-fg-muted hover:text-ui-fg flex cursor-pointer items-center gap-1.5"
          onClick={onClose}
        >
          <i className="fa-solid fa-xmark" aria-hidden />
          Close
        </button>
      </header>
      {parted && (
        <p className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden />
          <span className="grow">
            They show different pages: the draft {shown.draft}, the branch {shown.branch}.
          </span>
          <button type="button" className="cursor-pointer font-medium underline" onClick={handleAlign}>
            {`Open ${shown.draft ?? ''} on the branch too`}
          </button>
        </p>
      )}
      <div className="min-h-0 grow p-3">
        <div ref={stageRef} className="relative [isolation:isolate] h-full w-full overflow-hidden">
          {side && (
            <>
              <span className="text-ui-fg-muted absolute flex items-center" style={{ left: lefts.draft, top: 4 }}>
                The draft
              </span>
              <span className="absolute" style={{ left: lefts.branch, top: 2 }}>
                <BranchPill name={branch} tone={tone} />
              </span>
            </>
          )}
          {/* Bordered side by side alone: over each other, a border would set one a pixel off the other. */}
          <div
            className={clsx('border-ui-line absolute overflow-hidden bg-white', { border: side })}
            style={frameBox('draft')}
          >
            <iframe ref={handleDraftFrame} title="The draft" src={urls.draft} style={frameStyle} className="border-0" />
          </div>
          <div
            className={clsx('border-ui-line absolute overflow-hidden bg-white', { border: side })}
            style={{
              ...frameBox('branch'),
              ...(mode === 'slider' ? { clipPath: `inset(0 0 0 ${String(split)}%)` } : {}),
              ...(mode === 'difference' ? { mixBlendMode: 'difference' as const } : {})
            }}
          >
            <iframe
              ref={handleBranchFrame}
              title={`The branch ${branch}`}
              src={urls.branch}
              style={frameStyle}
              className="border-0"
            />
          </div>
          {mode === 'slider' && (
            <div
              className="bg-primary-500 absolute w-0.5"
              style={{ left: lefts.branch + (shownWidth * split) / 100 - 1, top: 0, height }}
            >
              <button
                type="button"
                aria-label="Drag to move the line between the draft and the branch"
                className="bg-primary-500 absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full text-white shadow-lg"
                onPointerDown={handleDragStart}
              >
                <i className="fa-solid fa-arrows-left-right text-[11px]" aria-hidden />
              </button>
            </div>
          )}
          {dragging && (
            <div
              className="absolute inset-0 cursor-ew-resize"
              onPointerMove={handleDrag}
              onPointerUp={handleDragEnd}
              onPointerLeave={handleDragEnd}
            />
          )}
        </div>
      </div>
    </section>,
    document.body
  );
};

export default BranchCompare;
