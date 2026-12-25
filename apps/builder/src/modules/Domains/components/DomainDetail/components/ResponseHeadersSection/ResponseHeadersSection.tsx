import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { headerRowsOf, headerRowsProblem, headersOfRows } from '../../../../security';
import HeaderField from '../HeaderField';

import type { HeaderRow } from '../../../../security';
import type { ResponseHeaders } from '@plitzi/sdk-shared/responseSecurity';

export type ResponseHeadersSectionProps = {
  domain: string;
  kept: ResponseHeaders;
  onSaved: () => void;
};

/**
 * Headers of the domain's own on every response — `X-Robots-Tag`, `Referrer-Policy`, `Permissions-Policy`… — over the
 * server's of the same name. What another setting says (the policies, https, framing) or the server says of what it
 * sends is refused by the server, naming what sets it.
 */
const ResponseHeadersSection = ({ domain, kept, onSaved }: ResponseHeadersSectionProps) => {
  const { mutate } = useBuilderNetwork();
  const [rows, setRows] = useState<HeaderRow[]>(() => headerRowsOf(kept));
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const asked = headersOfRows(rows);
  const problem = headerRowsProblem(rows);
  const changed = problem !== undefined || JSON.stringify(asked) !== JSON.stringify(kept);

  const handleChange = useCallback((next: HeaderRow) => {
    setRows(current => current.map(row => (row.id === next.id ? next : row)));
    setSaid(undefined);
  }, []);

  const handleRemove = useCallback((id: number) => {
    setRows(current => current.filter(row => row.id !== id));
    setSaid(undefined);
  }, []);

  const handleAdd = useCallback(() => {
    setRows(current => [...current, { id: Math.max(0, ...current.map(row => row.id)) + 1, name: '', value: '' }]);
  }, []);

  const handleSave = useCallback(async () => {
    if (problem) {
      setSaid({ tone: 'danger', words: problem });

      return;
    }

    setSaving(true);
    setSaid(undefined);
    const response = await mutate('SpaceSetDomainSecurity', { domain, headers: asked }, true, false);
    setSaving(false);
    if (response.result) {
      setRows(headerRowsOf(response.result.security.headers));
      setSaid({ tone: 'success', words: `Saved. ${domain} now sends them.` });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'They could not be saved.') });
    }
  }, [asked, domain, mutate, onSaved, problem]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="response-headers"
      title="Response headers"
      description="Your own headers for every response from this domain, such as Referrer-Policy, Permissions-Policy or X-Robots-Tag. They replace Plitzi’s headers with the same name. The Content-Security-Policy, https and framing have their own settings."
      actions={
        <Button size="sm" intent="secondary" onClick={handleAdd}>
          Add header
        </Button>
      }
      rows
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-ui-fg-subtle text-xs">
            Applies to the published site straight away, without publishing.
          </span>
          <Button size="sm" disabled={saving || !changed} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      {rows.length === 0 && (
        <span className="text-ui-fg-subtle px-5 py-4 text-xs">No headers of its own. It sends Plitzi’s.</span>
      )}
      {rows.length > 0 && (
        <ul aria-label="Response headers" className="divide-ui-line flex flex-col divide-y">
          {rows.map(row => (
            <HeaderField key={row.id} row={row} onChange={handleChange} onRemove={handleRemove} />
          ))}
        </ul>
      )}
      {said && (
        <div className="px-5 py-3">
          <Notice tone={said.tone}>{said.words}</Notice>
        </div>
      )}
    </ViewSection>
  );
};

export default ResponseHeadersSection;
