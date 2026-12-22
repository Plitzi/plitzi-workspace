import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import { componentLabel, instanceCounts } from '@pmodules/Components/helpers';

import useComponentFromPage from '../../../../hooks/useComponentFromPage';
import WriteBackSection from '../WriteBackSection';

import type { TakenSource } from '../../../../helpers/trees';
import type { ComponentOutcome } from '../../../../hooks/useComponentFromPage';
import type { SketchDocument } from '../../../../hooks/useSketchDocument';
import type { SketchConversion, SketchConvertOptions } from '@plitzi/sdk-authoring';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ComponentSectionProps = {
  page: SketchPage;
  conversion: SketchConversion;
  against: Pick<SketchConvertOptions, 'spaceClasses' | 'spaceVariables' | 'linkTargets'>;
  document: Pick<SketchDocument, 'change'>;
  allowed: boolean;
};

const NEW = 'new';

/**
 * The page as a component of the space, as the person decides: a new one, or one of the space's updated — the one it
 * was taken from by default, written back only where it changed; any other has what it holds replaced, after a
 * confirmation that says how many places show it.
 */
const ComponentSection = ({ page, conversion, against, document, allowed }: ComponentSectionProps) => {
  const [[flat = {}, components = {}]] = useBuilderStore(['schema.flat', 'schema.components']);
  const { showDialog } = useModal();
  const fromPage = useComponentFromPage(document);
  const from = page.source.kind === 'space-component' ? page.source : undefined;
  const [choice, setChoice] = useState(from && Object.hasOwn(components, from.componentId) ? from.componentId : NEW);
  const [label, setLabel] = useState(page.title);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ComponentOutcome>();
  const counts = useMemo(() => instanceCounts({ flat, components }), [components, flat]);
  const chosen = choice !== NEW && Object.hasOwn(components, choice) ? components[choice] : undefined;
  const takenFrom: TakenSource | undefined = from && chosen?.id === from.componentId ? from : undefined;
  const places = chosen ? (counts[chosen.id] ?? 0) : 0;

  const handleChoice = useCallback((next: string) => {
    setChoice(next);
    setOutcome(undefined);
  }, []);

  const handleMake = useCallback(async () => {
    setBusy(true);
    setOutcome(await fromPage.make(page, conversion, label));
    setBusy(false);
  }, [conversion, fromPage, label, page]);

  const handleReplace = useCallback(async () => {
    if (!chosen) {
      return;
    }

    const answer: unknown = await showDialog(
      <Modal.Header>
        <h4 className="text-sm font-semibold">{`Replace the content of “${componentLabel(chosen)}”?`}</h4>
      </Modal.Header>,
      <Modal.Body>
        <p className="text-sm">
          {`It becomes “${page.title}” as converted${places > 0 ? `, in the ${String(places)} place${places === 1 ? '' : 's'} that show it` : ''}. Its props stay, and its current content is removed. You can undo this from the header.`}
        </p>
      </Modal.Body>,
      confirmFooter('Replace', true),
      { size: 'sm' }
    );
    if (answer !== true) {
      return;
    }

    setBusy(true);
    setOutcome(await fromPage.replace(page, conversion, chosen.id));
    setBusy(false);
  }, [chosen, conversion, fromPage, page, places, showDialog]);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded border p-2">
      <h3 className="text-ui-fg text-xs font-semibold">As a component</h3>
      <Select size="xs" label="Into" value={choice} onChange={handleChoice}>
        <option value={NEW}>A new component</option>
        {Object.values(components).map(component => (
          <option key={component.id} value={component.id}>
            {`Update “${componentLabel(component)}” · ${String(counts[component.id] ?? 0)} place(s)${from?.componentId === component.id ? ' · where this came from' : ''}`}
          </option>
        ))}
      </Select>
      {choice === NEW && (
        <>
          <Input size="xs" label="Name" value={label} onChange={setLabel} />
          <Button size="xs" intent="primary" disabled={!allowed || busy || outcome?.done} onClick={handleMake}>
            {busy ? 'Creating it…' : 'Create component'}
          </Button>
        </>
      )}
      {takenFrom && (
        <WriteBackSection page={page} source={takenFrom} against={against} document={document} allowed={allowed} />
      )}
      {chosen && !takenFrom && (
        <>
          <p className="text-ui-fg-muted text-xs">
            {`This page did not come from it. Its content will be replaced by this page${places > 0 ? `, in its ${String(places)} place${places === 1 ? '' : 's'}` : ''}.`}
          </p>
          <Button size="xs" intent="secondary" disabled={!allowed || busy} onClick={handleReplace}>
            {busy ? 'Writing…' : 'Replace its content…'}
          </Button>
        </>
      )}
      {outcome?.done && (
        <Notice tone="success">
          {`Saved to the component “${outcome.componentId}”.`}
          {outcome.imagesToSet > 0 && ` ${String(outcome.imagesToSet)} image(s) to set before it is published.`}
        </Notice>
      )}
      {outcome && !outcome.done && <Notice tone="danger">{outcome.reason}</Notice>}
    </div>
  );
};

export default ComponentSection;
