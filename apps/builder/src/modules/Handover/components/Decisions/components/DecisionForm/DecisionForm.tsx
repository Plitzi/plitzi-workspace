import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import { DECISION_BODY_MOST, DECISION_TITLE_MOST } from '@plitzi/sdk-shared/handover';
import Notice from '@pmodules/App/components/Notice';

import { aboutKey, aboutOfKey } from '../../../../helpers';

import type { TSpaceDecision } from '@plitzi/sdk-shared/network';

export type DecisionFormProps = {
  /** The decision being changed; a new one when none. */
  editing?: TSpaceDecision;
  /** What it may be about: the pages, and the element selected. */
  pages: { id: string; name: string }[];
  selected?: { id: string; label: string };
  refused?: string;
  onSave: (written: { title: string; body: string; about: { pageId?: string; elementId?: string } }) => void;
  onCancel: () => void;
};

/** A decision written: what was decided in a line, why, and — when it is about one — the page or element. */
const DecisionForm = ({ editing, pages, selected, refused, onSave, onCancel }: DecisionFormProps) => {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [about, setAbout] = useState(aboutKey(editing?.about ?? undefined));
  const keptElement = editing?.about?.elementId;

  const handleTitle = useCallback((value: string) => setTitle(value), []);

  const handleBody = useCallback((value: string) => setBody(value), []);

  const handleAbout = useCallback((value: string) => setAbout(value), []);

  const handleSave = useCallback(
    () => onSave({ title: title.trim(), body: body.trim(), about: aboutOfKey(about) }),
    [about, body, onSave, title]
  );

  return (
    <div className="border-ui-line bg-ui-raised flex flex-col gap-2 rounded-lg border p-3">
      <Input
        size="xs"
        label="What was decided"
        placeholder="One typeface for the whole site"
        maxLength={DECISION_TITLE_MOST}
        value={title}
        onChange={handleTitle}
      />
      <TextArea
        size="xs"
        label="Why"
        placeholder="What led to it, and what it rules out: the next person will want to know."
        rows={4}
        maxLength={DECISION_BODY_MOST}
        value={body}
        onChange={handleBody}
      />
      <Select size="xs" label="About" value={about} onChange={handleAbout}>
        <option value="">The whole space</option>
        {selected && <option value={`element:${selected.id}`}>The selected element: {selected.label}</option>}
        {keptElement && keptElement !== selected?.id && (
          <option value={`element:${keptElement}`}>The element {keptElement}</option>
        )}
        {pages.map(page => (
          <option key={page.id} value={`page:${page.id}`}>
            The page {page.name}
          </option>
        ))}
      </Select>
      {refused && <Notice tone="caution">{refused}</Notice>}
      <span className="flex justify-end gap-1">
        <Button size="xs" intent="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="xs" disabled={!title.trim() || !body.trim()} onClick={handleSave}>
          {editing ? 'Save the decision' : 'Keep the decision'}
        </Button>
      </span>
    </div>
  );
};

export default DecisionForm;
