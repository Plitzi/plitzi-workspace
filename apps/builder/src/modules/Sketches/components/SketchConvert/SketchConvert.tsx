import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback, useMemo, useState } from 'react';

import { SKETCH_CONVERT_PRESETS, sketchPageToSnippet } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { isSketchDraft } from '@plitzi/sdk-shared/sketch';
import { childrenOf } from '@plitzi/sdk-shared/sketch';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import Notice from '@pmodules/App/components/Notice';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { useSaveSnippet } from '@pmodules/Builder/hooks/useSaveAsSnippet';
import useUploadSnippet from '@pmodules/Builder/hooks/useUploadSnippet';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import ComponentSection from './components/ComponentSection';
import ConvertOptions from './components/ConvertOptions';
import ConvertPreview from './components/ConvertPreview';
import ConvertReview from './components/ConvertReview';
import PartToggle from './components/PartToggle';
import WriteBackSection from './components/WriteBackSection';
import { CONVERT_WIDTHS, WIDTH_TABS, convertTargetsOf, flowPlanOf, pageNamesFor, takenBy } from '../../helpers/convert';
import useConversion from '../../hooks/useConversion';
import useConvertPage from '../../hooks/useConvertPage';

import type { ConvertTarget, ConvertWidth } from '../../helpers/convert';
import type { ConvertOutcome } from '../../hooks/useConvertPage';
import type { SketchDocument } from '../../hooks/useSketchDocument';
import type { SketchConvertPart, SketchLayout } from '@plitzi/sdk-authoring';
import type { SketchFlow, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchConvertProps = {
  sketchId: string;
  page: SketchPage;
  pages: Record<string, SketchPage>;
  /** The sketch's flows: one this page is in may be made pages of the space at once. */
  flows: readonly SketchFlow[];
  document: Pick<SketchDocument, 'change'>;
  onClose: () => void;
};

/**
 * A sketch's page taken to the space, as the person chooses: first what it becomes — a new page, a component, or the page
 * it was taken from updated — then what of it, how each free layer is laid out and the tokens it tried taken or left. Seen
 * as it will be at its width, a tablet's and a phone's, with the classes it writes, the images to set and what will not
 * adapt. Nothing is written until the person says so, with the one button of what they chose.
 */
const SketchConvert = ({ sketchId, page, pages, flows, document, onClose }: SketchConvertProps) => {
  const { may } = useSpaceAccess();
  const { eventBridge } = use(EventBridgeContext);
  const { openPanel } = use(SidebarPanelContext);
  const getSchema = useBuilderStoreGetter('schema');
  const [lastParts, setLastParts] = useStorage<SketchConvertPart[]>(`builder-state.sketches.convert.${sketchId}`, [
    ...SKETCH_CONVERT_PRESETS.everything
  ]);
  const [parts, setParts] = useState<SketchConvertPart[]>(lastParts);
  const wireframe = isSketchDraft(page);
  const [layers, setLayers] = useState<string[]>([]);
  const [layouts, setLayouts] = useState<Record<string, SketchLayout>>({});
  const [names, setNames] = useState(() => pageNamesFor(page.title, takenBy(getSchema())));
  const [taken, setTaken] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(Object.keys(page.tries).map(name => [name, true]))
  );
  const targets = useMemo(() => convertTargetsOf(page.source), [page.source]);
  const [target, setTarget] = useState<ConvertTarget>(targets[0].id);
  const [width, setWidth] = useState<ConvertWidth>('desktop');
  const [slugEdited, setSlugEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ConvertOutcome>();

  const tries = useMemo(
    () =>
      parts.includes('tries')
        ? Object.fromEntries(
            Object.entries(page.tries).flatMap(([name, value]) => (taken[name] && value ? [[name, value]] : []))
          )
        : {},
    [page.tries, parts, taken]
  );
  const { conversion, against, holders, authored, refusal, preview } = useConversion(page, pages, {
    name: names.name,
    parts,
    layers,
    layouts,
    tries
  });
  const convert = useConvertPage(document);
  const saveSnippet = useSaveSnippet();
  const uploadSnippet = useUploadSnippet();
  const topLayers = useMemo(() => childrenOf(page, page.id).filter(node => !node.hidden), [page]);
  const allowed = may('spaceUpdate');
  const flow = flows.find(each => each.pageIds.includes(page.id) || each.startPageId === page.id);
  const flowPages = useMemo(
    () =>
      flow
        ? [...new Set([flow.startPageId, ...flow.pageIds])].flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : []))
        : [],
    [flow, pages]
  );
  const [flowSaid, setFlowSaid] = useState<string>();

  const handleTry = useCallback((name: string, on: boolean) => setTaken(current => ({ ...current, [name]: on })), []);

  // The address follows the name until the person writes one of their own.
  const handleName = useCallback(
    (value: string) =>
      setNames(current => {
        const derived = pageNamesFor(value, takenBy(getSchema()));

        return { ...derived, name: value, slug: slugEdited ? current.slug : derived.slug };
      }),
    [getSchema, slugEdited]
  );

  const handleSlug = useCallback((value: string) => {
    setSlugEdited(true);
    setNames(current => ({ ...current, slug: value }));
  }, []);

  const handleConvert = useCallback(async () => {
    setBusy(true);
    setLastParts(parts);
    const done = await convert({ sketchId, page, conversion, names, tries, comments: parts.includes('comments') });
    setBusy(false);
    setOutcome(done);
  }, [conversion, convert, names, page, parts, setLastParts, sketchId, tries]);

  // Each page of the flow as chosen here, every layer and the layouts found; each written in turn, the first refusal
  // stopping the rest and said.
  const handleConvertFlow = useCallback(async () => {
    setBusy(true);
    setLastParts(parts);
    const plan = flowPlanOf(flowPages, takenBy(getSchema()));
    const linkTargets = {
      ...against.linkTargets,
      ...Object.fromEntries(plan.map(each => [each.page.id, each.names.id]))
    };
    const made: string[] = [];
    for (const { page: each, names: named } of plan) {
      const flowConversion = sketchPageToSnippet(each, {
        ...against,
        linkTargets,
        name: named.name,
        parts
      });
      const done = await convert({
        sketchId,
        page: each,
        conversion: flowConversion,
        names: named,
        tries: {},
        comments: parts.includes('comments')
      });
      if (!done.done) {
        setFlowSaid(
          `“${each.title}” could not be made (${done.reason}). Created before it: ${made.join(', ') || 'none'}.`
        );
        setBusy(false);

        return;
      }

      made.push(`/${named.slug}`);
    }

    setFlowSaid(`The pages of the flow are now in the space: ${made.join(', ')}.`);
    setBusy(false);
  }, [against, convert, flowPages, getSchema, parts, setLastParts, sketchId]);

  // What converts, as chosen, kept as a snippet of the space's assets: a section explored once, at hand for every page.
  const handleSaveSnippet = useCallback(async () => {
    if (!authored) {
      return;
    }

    await saveSnippet(({ name, description, cdnIdentifier, bucketIdentifier }) =>
      uploadSnippet(
        { cdnIdentifier, bucketIdentifier },
        { ...authored.snippet, definition: { ...authored.snippet.definition, name, description: description ?? '' } }
      )
    );
  }, [authored, saveSnippet, uploadSnippet]);

  const handleOpenPage = useCallback(() => {
    if (outcome?.done) {
      openPanel('pages');
      void eventBridge.emit('builder', 'builderSetBaseContext', outcome.spacePageId);
    }
  }, [eventBridge, openPanel, outcome]);

  const handleWidth = useCallback((id: ConvertWidth) => setWidth(id), []);

  const conversionChoices = (
    <>
      <ConvertOptions
        page={page}
        conversion={conversion}
        holders={holders}
        topLayers={topLayers}
        parts={parts}
        onParts={setParts}
        layers={layers}
        onLayers={setLayers}
        layouts={layouts}
        onLayouts={setLayouts}
        wireframe={wireframe}
      />
      <ConvertReview page={page} conversion={conversion} warnings={authored?.warnings ?? []} />
      {refusal && <Notice tone="danger">{refusal}</Notice>}
    </>
  );

  return (
    <section
      aria-label={`Add “${page.title}” to the space`}
      className="bg-ui-backdrop absolute inset-0 z-20 flex min-h-0"
    >
      <div className="border-ui-line bg-ui-panel flex w-80 shrink-0 flex-col border-r">
        <div className="flex shrink-0 flex-col gap-3 p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-ui-fg min-w-0 truncate text-sm font-semibold">Add “{page.title}” to the space</h2>
            <Button className="shrink-0" size="xs" intent="secondary" title="Back to the sketch" onClick={onClose}>
              Back
            </Button>
          </div>
          <ViewTabs label="What it becomes" tabs={targets} selected={target} onSelect={setTarget} />
          {!allowed && <Notice tone="caution">Your role cannot add pages to this space.</Notice>}
        </div>
        <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-3 pb-3">
          {target === 'source' && (page.source.kind === 'space-page' || page.source.kind === 'space-part') && (
            <WriteBackSection
              page={page}
              source={page.source}
              against={against}
              document={document}
              allowed={allowed}
            />
          )}
          {target === 'component' && (
            <>
              <ComponentSection
                page={page}
                conversion={conversion}
                against={against}
                document={document}
                allowed={allowed}
              />
              {conversionChoices}
            </>
          )}
          {target === 'page' && (
            <>
              <div className="flex flex-col gap-2">
                {page.breakpoint !== 'desktop' && (
                  <p className="text-ui-fg-muted text-xs">
                    {`Drawn at a ${page.breakpoint}’s width. The new page will look like this at every width until you set its other breakpoints.`}
                  </p>
                )}
                <Input size="xs" label="Name" value={names.name} onChange={handleName} />
                <Input size="xs" label="Address" value={names.slug} onChange={handleSlug} />
              </div>
              {parts.includes('tries') && Object.keys(page.tries).length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-ui-fg text-xs font-semibold">Tokens to change in the space</h3>
                  <ul className="flex flex-col gap-1">
                    {Object.entries(page.tries).map(([name, value]) => (
                      <PartToggle
                        key={name}
                        id={name}
                        label={`${name} → ${value ?? ''}`}
                        checked={taken[name] ?? false}
                        onToggle={handleTry}
                      />
                    ))}
                  </ul>
                </div>
              )}
              {conversionChoices}
              <div className="flex flex-col gap-2">
                <h3 className="text-ui-fg text-xs font-semibold">Other ways to keep it</h3>
                <Button size="xs" intent="secondary" disabled={!allowed || !authored} onClick={handleSaveSnippet}>
                  Save as a snippet
                </Button>
                {flow && flowPages.length > 1 && (
                  <Button size="xs" intent="secondary" disabled={!allowed || busy} onClick={handleConvertFlow}>
                    {`Create pages from the flow “${flow.name}” (${String(flowPages.length)})`}
                  </Button>
                )}
                {flowSaid && <Notice tone="info">{flowSaid}</Notice>}
              </div>
            </>
          )}
        </div>
        {target === 'page' && (
          <div className="border-ui-line flex shrink-0 flex-col gap-2 border-t p-3">
            {outcome?.done && (
              <Notice tone="success">
                {`“${page.title}” is now a page of the space, at /${names.slug}.`}
                {outcome.imagesToSet > 0 && ` ${String(outcome.imagesToSet)} image(s) to set before it is published.`}
                {outcome.threadsMoved > 0 && ` ${String(outcome.threadsMoved)} thread(s) moved onto it.`}
              </Notice>
            )}
            {outcome && !outcome.done && <Notice tone="danger">{outcome.reason}</Notice>}
            {outcome?.done ? (
              <Button size="sm" intent="primary" onClick={handleOpenPage}>
                Open the page
              </Button>
            ) : (
              <Button size="sm" intent="primary" disabled={!allowed || busy || !authored} onClick={handleConvert}>
                {busy ? 'Creating the page…' : 'Create page'}
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="flex min-w-0 grow flex-col">
        <div className="border-ui-line flex shrink-0 items-center border-b px-3 py-2">
          <ViewTabs label="Width" tabs={WIDTH_TABS} selected={width} onSelect={handleWidth} size="xs" />
        </div>
        {preview && (
          <ConvertPreview
            preview={preview}
            width={CONVERT_WIDTHS[width] || page.width}
            height={Math.round(page.height * Math.max(1, page.width / (CONVERT_WIDTHS[width] || page.width)))}
          />
        )}
      </div>
    </section>
  );
};

export default SketchConvert;
