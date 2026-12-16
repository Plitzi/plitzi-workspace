import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import ViewSection from '@pmodules/App/components/ViewSection';
import useOpenSettings from '@pmodules/App/hooks/useOpenSettings';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import { domainSecurityWords } from '@pmodules/Domains/security';

import AddressRow from '../AddressRow';

import type { SpaceCspMode } from '@plitzi/sdk-shared';

export type DomainsSecurityProps = {
  /** What Plitzi holds its own addresses to. */
  plitziMode: SpaceCspMode;
  /** What a domain of the owner's that says none of its own is held to. */
  defaultMode: SpaceCspMode;
};

/**
 * What each address holds its pages to, in a line each — its Content-Security-Policy, its https and framing — and the
 * way to its page in Domains, where each is set: a policy depends on what that address's pages load, so none is the
 * whole site's.
 */
const DomainsSecurity = ({ plitziMode, defaultMode }: DomainsSecurityProps) => {
  const openSettings = useOpenSettings();
  const { targets: catalog } = useSpaceTargets();
  const targets = catalog?.targets ?? [];
  const address = targets.find(target => target.ownAddress);
  const own = targets.filter(target => target.security !== null);

  const handleOpenDomain = useCallback((domain: string) => openSettings('domains', domain), [openSettings]);

  const handleAddDomain = useCallback(() => openSettings('domains', ''), [openSettings]);

  return (
    <ViewSection
      id="domain-security"
      title="Each address"
      description="Its Content-Security-Policy, its https and the sites that may frame it are set on its page in Domains: each address loads its own scripts and content, so each keeps to its own."
      rows
    >
      <ul aria-label="Each address" className="divide-ui-line flex flex-col divide-y">
        {address && (
          <AddressRow
            domain={address.domain}
            summary="Your Plitzi address · Content-Security-Policy, https and framing: Plitzi’s"
            policy={plitziMode}
            onOpen={handleOpenDomain}
          />
        )}
        {own.map(target => (
          <AddressRow
            key={target.id}
            domain={target.domain}
            summary={target.security ? domainSecurityWords(target.security) : ''}
            policy={target.security?.cspMode ?? defaultMode}
            onOpen={handleOpenDomain}
          />
        ))}
      </ul>
      {catalog && own.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <span className="text-ui-fg-subtle text-xs">
            No domain of your own yet: one sets its own https, Content-Security-Policy and the sites that may frame it.
          </span>
          <Button size="xs" intent="secondary" onClick={handleAddDomain}>
            Add a domain
          </Button>
        </div>
      )}
    </ViewSection>
  );
};

export default DomainsSecurity;
