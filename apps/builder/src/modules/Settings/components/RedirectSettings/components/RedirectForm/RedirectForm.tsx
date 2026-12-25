import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import { isRedirectStatus } from '@plitzi/sdk-shared/navigation';
import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';

import type { RedirectDraft, RedirectPage } from '../../helpers';
import type { FormEvent } from 'react';

export type RedirectFormProps = {
  /** What it starts from: a redirect being changed, or a new one. */
  draft: RedirectDraft;
  pages: RedirectPage[];
  submitLabel: string;
  /** Saves it, or answers why it is not taken. */
  onSave: (draft: RedirectDraft) => string | undefined;
  onCancel: () => void;
};

/** One redirect, written: the old address, where it goes, and for how long. */
const RedirectForm = ({ draft: initial, pages, submitLabel, onSave, onCancel }: RedirectFormProps) => {
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState<string>();

  const change = useCallback((changed: Partial<RedirectDraft>) => {
    setProblem(undefined);
    setDraft(was => ({ ...was, ...changed }));
  }, []);

  const handleFrom = useCallback((from: string) => change({ from }), [change]);

  const handlePage = useCallback((pageId: string) => change({ pageId }), [change]);

  const handleAddress = useCallback((address: string) => change({ address }), [change]);

  const handleStatus = useCallback(
    (value: string) => {
      const status = Number(value);
      if (isRedirectStatus(status)) {
        change({ status });
      }
    },
    [change]
  );

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      setProblem(onSave(draft));
    },
    [draft, onSave]
  );

  return (
    <form onSubmit={handleSubmit} className="divide-ui-line flex flex-col divide-y">
      <SettingRow
        label="Old address"
        description="The part after your domain. /blog/{{slug}} takes any post, and /old/* everything under it."
        htmlFor="redirect-from"
      >
        <Input
          size="sm"
          id="redirect-from"
          name="redirect-from"
          value={draft.from}
          placeholder="/old-page"
          autoFocus
          onChange={handleFrom}
        />
      </SettingRow>
      <SettingRow
        label="Goes to"
        description="A page keeps its redirects when its address changes again."
        htmlFor="redirect-page"
      >
        <Select size="sm" id="redirect-page" name="redirect-page" value={draft.pageId} onChange={handlePage}>
          <option value="">Another address or site</option>
          {pages.map(({ id, name, address }) => (
            <option key={id} value={id}>
              {`${name} · ${address}`}
            </option>
          ))}
        </Select>
        {draft.pageId === '' && (
          <Input
            size="sm"
            name="redirect-address"
            aria-label="Address or site it goes to"
            value={draft.address}
            placeholder="/new-page or https://example.com"
            onChange={handleAddress}
          />
        )}
      </SettingRow>
      <SettingRow
        label="Type"
        description="Permanent moves the old address’s place in search results to the new one. Browsers remember it, so it is hard to take back."
        htmlFor="redirect-status"
      >
        <Select
          size="sm"
          id="redirect-status"
          name="redirect-status"
          value={String(draft.status)}
          onChange={handleStatus}
        >
          <option value="302">Temporary (302)</option>
          <option value="301">Permanent (301)</option>
        </Select>
      </SettingRow>
      <div className="flex flex-col gap-3 px-5 py-4">
        {problem !== undefined && <Notice tone="danger">{problem}</Notice>}
        <div className="flex gap-2">
          <Button size="sm" type="submit">
            {submitLabel}
          </Button>
          <Button size="sm" type="button" intent="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
};

export default RedirectForm;
