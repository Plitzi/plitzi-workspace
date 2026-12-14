import { useCallback } from 'react';

import { SKETCH_PAGE_TEMPLATES } from '@plitzi/sdk-authoring';

import { SKETCH_UI, keepFromPage } from '../../../../helpers/pointer';

export type EmptyPageStartProps = {
  pageId: string;
  zoom: number;
  onFill: (pageId: string, templateId: string) => void;
};

type StartButtonProps = { pageId: string; templateId: string; title: string; what: string } & Pick<
  EmptyPageStartProps,
  'onFill'
>;

const StartButton = ({ pageId, templateId, title, what, onFill }: StartButtonProps) => {
  const handleClick = useCallback(() => onFill(pageId, templateId), [onFill, pageId, templateId]);

  return (
    <button
      type="button"
      title={what}
      className="border-ui-line bg-ui-panel text-ui-fg hover:bg-ui-hover cursor-pointer rounded-md border px-2.5 py-1 text-xs"
      onClick={handleClick}
    >
      {title}
    </button>
  );
};

const STARTS = SKETCH_PAGE_TEMPLATES.filter(template => template.blocks.length > 0);

/**
 * What an empty page offers instead of nothing: to start from a whole page — a landing, pricing, a sign-in… — in the
 * space's own colours, or the library (+). Drawn at the screen's size whatever the zoom; gone once anything is on it.
 */
const EmptyPageStart = ({ pageId, zoom, onFill }: EmptyPageStartProps) => (
  <div
    className="pointer-events-none absolute inset-0 flex items-center justify-center"
    aria-label="Start this page"
    role="group"
  >
    <div
      {...SKETCH_UI}
      className="bg-ui-panel/95 border-ui-line pointer-events-auto flex max-w-96 flex-col items-center gap-2 rounded-xl border p-4 text-center shadow-md"
      style={{ transform: `scale(${String(1 / zoom)})` }}
      onPointerDown={keepFromPage}
    >
      <p className="text-ui-fg text-sm font-semibold">Start this page from</p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {STARTS.map(template => (
          <StartButton
            key={template.id}
            pageId={pageId}
            templateId={template.id}
            title={template.title}
            what={template.what}
            onFill={onFill}
          />
        ))}
      </div>
      <p className="text-ui-fg-subtle text-xs">or press + for the library, or put things down from the left.</p>
    </div>
  </div>
);

export default EmptyPageStart;
