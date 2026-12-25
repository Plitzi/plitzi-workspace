import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import CopyButton from '@pmodules/App/components/CopyButton';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { recordHost } from '../../../../helpers';

import type { SpaceDomainVerification, SpaceTarget } from '@plitzi/sdk-shared';

export type DomainDnsProps = {
  target: SpaceTarget;
  onChecked: () => void;
};

/** What a check found, in a sentence: connected, or which record is not there yet. */
const checkWords = (verification: SpaceDomainVerification): { tone: 'success' | 'caution'; words: string } => {
  if (verification.ownership.ok && verification.routing.ok) {
    return { tone: 'success', words: 'Both records were found. The domain is connected.' };
  }

  const missing = verification.ownership.ok ? verification.routing : verification.ownership;
  if (missing.outcome === 'unknown') {
    return { tone: 'caution', words: 'The DNS could not be checked right now. Try again in a minute.' };
  }

  if (!verification.ownership.ok) {
    return {
      tone: 'caution',
      words: 'The TXT record was not found yet. Records can take a few minutes, or sometimes hours, to appear.'
    };
  }

  return {
    tone: 'caution',
    words: 'The domain is verified as yours, but does not point to Plitzi yet. Add its CNAME or A record.'
  };
};

/**
 * The records a domain's DNS must hold — its TXT proves it is the owner's, its CNAME or A sends it to Plitzi — each
 * ready to copy, and a check made now. A domain is served once both are seen.
 */
const DomainDns = ({ target, onChecked }: DomainDnsProps) => {
  const { mutate } = useBuilderNetwork();
  const [checking, setChecking] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'caution' | 'danger'; words: string }>();

  const handleCheck = useCallback(async () => {
    setChecking(true);
    setSaid(undefined);
    const response = await mutate('SpaceVerifyDomain', { domain: target.domain }, true, false);
    setChecking(false);
    if (response.result) {
      setSaid(checkWords(response.result.verification));
      onChecked();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'Its records could not be checked.') });
    }
  }, [mutate, onChecked, target.domain]);

  const handleCheckClick = useCallback(() => void handleCheck(), [handleCheck]);

  return (
    <ViewSection
      id="domain-dns"
      title="DNS records"
      description="Add these at the company where you bought your domain. The domain works once both are found."
      actions={
        <Button size="sm" intent="secondary" disabled={checking} onClick={handleCheckClick}>
          {checking ? 'Checking…' : 'Check DNS now'}
        </Button>
      }
    >
      {target.verified && target.dns.graceExpiresAt !== null && (
        <Notice tone="caution">
          {`Its records were not found recently. It will keep working until ${new Date(target.dns.graceExpiresAt * 1000).toUTCString()}. Add them again before then.`}
        </Notice>
      )}
      {target.dns.required.length === 0 && (
        <span className="text-ui-fg-subtle text-xs">Nothing to add: Plitzi manages this domain’s records.</span>
      )}
      {target.dns.required.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-xs">
            <thead className="text-ui-fg-subtle">
              <tr>
                <th className="py-1.5 pr-3 font-medium">Type</th>
                <th className="py-1.5 pr-3 font-medium">Name</th>
                <th className="py-1.5 pr-3 font-medium">Value</th>
                <th className="py-1.5 font-medium">
                  <span className="sr-only">Copy</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-ui-line divide-y">
              {target.dns.required.map(record => (
                <tr key={`${record.type}|${record.name}`} className="align-top">
                  <td className="text-ui-fg py-2 pr-3 font-mono">{record.type}</td>
                  <td className="py-2 pr-3">
                    <span className="flex flex-col">
                      <span className="text-ui-fg font-mono break-all">{recordHost(record.name, target.domain)}</span>
                      <span className="text-ui-fg-subtle break-all">{record.name}</span>
                    </span>
                  </td>
                  <td className="text-ui-fg py-2 pr-3 font-mono break-all">{record.value}</td>
                  <td className="py-2">
                    <CopyButton value={record.value} label="Copy" title={`Copy the ${record.type} value`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {said && <Notice tone={said.tone}>{said.words}</Notice>}
    </ViewSection>
  );
};

export default DomainDns;
