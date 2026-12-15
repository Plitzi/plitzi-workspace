import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { isCompareReport } from '@plitzi/sdk-shared/reviews';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { comparedUrl, outlined, pageNameOf } from '../../helpers';
import ReviewsContext from '../../ReviewsContext';

import type { CompareCommand, VersionComparison } from '@plitzi/sdk-shared/reviews';
import type { ChangeEvent } from 'react';

type Mode = 'side' | 'overlay';

/**
 * Two versions of a page set side by side — or one over the other, the newer faded in — each drawn by the server as it
 * would be served, the changed elements outlined, the two scrolled together; beside them, what changed, said as the
 * Activity says it. Closed by its cross or Escape.
 */
const CompareView = () => {
  const { compared, compare } = use(ReviewsContext);
  const { query } = useBuilderNetwork();
  const [[flat, pages, pageFolders, currentPageId]] = useBuilderStore([
    'schema.flat',
    'schema.pages',
    'schema.pageFolders',
    'navigation.currentPageId'
  ]);
  const [comparison, setComparison] = useState<VersionComparison | null | undefined>();
  const [pageId, setPageId] = useState<string>(currentPageId);
  const [mode, setMode] = useState<Mode>('side');
  const [fade, setFade] = useState(50);
  const [together, setTogether] = useState(true);
  const fromFrame = useRef<HTMLIFrameElement>(null);
  const toFrame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!compared) {
      return undefined;
    }

    let live = true;
    void query(
      'SpaceVersionCompare',
      {
        fromEnvironment: compared.from.environment,
        toEnvironment: compared.to.environment,
        // Each side its environment and, apart, its branch — a branch as it is now.
        ...(compared.from.branch === undefined ? {} : { fromBranch: compared.from.branch }),
        ...(compared.to.branch === undefined ? {} : { toBranch: compared.to.branch }),
        ...(compared.from.revision === undefined ? {} : { fromRevision: compared.from.revision }),
        ...(compared.to.revision === undefined ? {} : { toRevision: compared.to.revision })
      },
      'network-only',
      true
    ).then(answer => {
      if (!live) {
        return;
      }

      const said = answer.result?.SpaceVersionCompare ?? null;
      setComparison(said);
      // The page the changes are on, when the open one has none of them.
      const changedPage = said?.elements.find(element => pages.includes(element.rootId))?.rootId;
      if (changedPage && !said.elements.some(element => element.rootId === currentPageId)) {
        setPageId(changedPage);
      }
    });

    return () => {
      live = false;
    };
  }, [compared, currentPageId, pages, query]);

  const path = useMemo(() => getPageFullPath(flat, pageFolders, pageId, true) || '/', [flat, pageFolders, pageId]);

  // What each frame says: ready to be told what to outline, or scrolled — then the other follows.
  useEffect(() => {
    if (!comparison) {
      return undefined;
    }

    const tell = (frame: HTMLIFrameElement | null, command: CompareCommand) =>
      frame?.contentWindow?.postMessage(command, '*');
    const listen = (event: MessageEvent) => {
      if (!isCompareReport(event.data)) {
        return;
      }

      const from = event.source === fromFrame.current?.contentWindow;
      const to = event.source === toFrame.current?.contentWindow;
      if (!from && !to) {
        return;
      }

      if (event.data.type === 'plitzi-compare:ready') {
        tell(from ? fromFrame.current : toFrame.current, {
          type: 'plitzi-compare:highlight',
          elementIds: outlined(comparison, from ? 'from' : 'to')
        });

        return;
      }

      if (together) {
        tell(from ? toFrame.current : fromFrame.current, {
          type: 'plitzi-compare:scroll',
          x: event.data.x,
          y: event.data.y
        });
      }
    };
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        compare(undefined);
      }
    };
    window.addEventListener('message', listen);
    window.addEventListener('keydown', close);

    return () => {
      window.removeEventListener('message', listen);
      window.removeEventListener('keydown', close);
    };
  }, [compare, comparison, together]);

  const handleClose = useCallback(() => compare(undefined), [compare]);

  const handlePage = useCallback((value: string) => setPageId(value), []);

  const handleMode = useCallback((value: string) => setMode(value === 'overlay' ? 'overlay' : 'side'), []);

  const handleFade = useCallback((e: ChangeEvent<HTMLInputElement>) => setFade(Number(e.target.value)), []);

  const handleTogether = useCallback((e: ChangeEvent<HTMLInputElement>) => setTogether(e.target.checked), []);

  if (!compared) {
    return null;
  }

  const onPage = comparison?.elements.filter(element => element.rootId === pageId) ?? [];

  return (
    <section
      role="dialog"
      aria-label={`Compare ${compared.title}`}
      className="bg-ui-backdrop text-ui-fg fixed inset-0 z-[1100] flex flex-col"
    >
      <header className="border-ui-line bg-ui-panel flex flex-wrap items-end gap-3 border-b px-4 py-2 text-xs">
        <h2 className="mr-auto self-center text-sm font-semibold">Compare {compared.title}</h2>
        <Select size="xs" label="Page" value={pageId} onChange={handlePage}>
          {pages.map(id => (
            <option key={id} value={id}>
              {pageNameOf(flat, id)}
            </option>
          ))}
        </Select>
        <Select size="xs" label="Show" value={mode} onChange={handleMode}>
          <option value="side">Side by side</option>
          <option value="overlay">One over the other</option>
        </Select>
        {mode === 'overlay' && (
          <label className="flex flex-col gap-1">
            <span className="text-ui-fg-muted">Newer, faded in</span>
            <input
              type="range"
              min={0}
              max={100}
              value={fade}
              aria-label="How much of the newer shows"
              onChange={handleFade}
            />
          </label>
        )}
        <Checkbox
          size="xs"
          id="compare-together"
          label="Scroll together"
          checked={together}
          onChange={handleTogether}
        />
        <Button size="xs" intent="secondary" onClick={handleClose}>
          Close
        </Button>
      </header>
      <div className="flex min-h-0 grow">
        {comparison === undefined && (
          <p className="text-ui-fg-subtle m-auto text-sm">Setting the versions side by side…</p>
        )}
        {comparison === null && (
          <p className="text-ui-fg-subtle m-auto text-sm">
            One of these versions is no longer kept: nothing to compare.
          </p>
        )}
        {comparison && (
          <>
            <div
              className={clsx('relative min-w-0 grow', {
                'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-px': mode === 'side'
              })}
            >
              <iframe
                ref={fromFrame}
                title="The older version"
                src={comparedUrl(comparison.fromUrl, path)}
                className={clsx('h-full w-full border-0 bg-white', { 'absolute inset-0': mode === 'overlay' })}
              />
              <iframe
                ref={toFrame}
                title="The newer version"
                src={comparedUrl(comparison.toUrl, path)}
                className={clsx('h-full w-full border-0 bg-white', { 'absolute inset-0': mode === 'overlay' })}
                style={mode === 'overlay' ? { opacity: fade / 100 } : undefined}
              />
            </div>
            <aside className="border-ui-line bg-ui-panel flex w-72 shrink-0 flex-col gap-3 overflow-y-auto border-l p-3 text-xs">
              <h3 className="font-semibold">What changed</h3>
              {comparison.lines.length === 0 && !comparison.styles && (
                <p className="text-ui-fg-subtle">Nothing: the two versions are the same.</p>
              )}
              {comparison.styles && <p>The classes, tokens, fonts or theme changed too.</p>}
              <ul className="flex flex-col gap-1">
                {comparison.lines.map(line => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h3 className="font-semibold">On this page</h3>
              {onPage.length === 0 && <p className="text-ui-fg-subtle">No element of this page changed.</p>}
              <ul className="flex flex-col gap-1">
                {onPage.map(element => (
                  <li key={element.id} className="flex items-center gap-1.5">
                    <span
                      className={clsx('rounded px-1 text-[10px]', {
                        'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200':
                          element.op === 'add',
                        'bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200': element.op === 'remove',
                        'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200': element.op === 'update'
                      })}
                    >
                      {element.op === 'add' ? 'new' : element.op === 'remove' ? 'gone' : 'changed'}
                    </span>
                    <span className="truncate">{element.label}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </>
        )}
      </div>
    </section>
  );
};

export default CompareView;
