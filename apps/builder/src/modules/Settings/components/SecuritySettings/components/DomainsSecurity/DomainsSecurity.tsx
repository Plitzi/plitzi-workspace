import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import useOpenSettings from '@pmodules/App/hooks/useOpenSettings';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import { domainSecurityWords, SCRIPT_POLICY_WORDS } from '@pmodules/Domains/security';

import AddressRow from '../AddressRow';

import type { SpaceScriptPolicy } from '@plitzi/sdk-shared';

export type DomainsSecurityProps = {
  /** What the Plitzi address keeps to — and each domain of the owner's that says none of its own. */
  sitePolicy: SpaceScriptPolicy;
};

/**
 * What each address holds its pages to, in a line each — its script policy, its https and framing — and the way to its
 * page in Domains, where each is set: a policy depends on what that address's pages load, so none is the whole site's.
 */
const DomainsSecurity = ({ sitePolicy }: DomainsSecurityProps) => {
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
      description="Its script policy, its https and the sites that may frame it are set on its page in Domains: each address loads its own scripts, so each keeps to its own."
      rows
    >
      {address && (
        <AddressRow
          domain={address.domain}
          summary={`Your Plitzi address · scripts: ${SCRIPT_POLICY_WORDS[sitePolicy].label.toLowerCase()} · https and framing: Plitzi’s`}
          onOpen={handleOpenDomain}
        />
      )}
      {catalog && own.length === 0 && (
        <SettingRow
          label="No domain of your own yet"
          description="Add one to choose how far browsers keep to https on it, a script policy of its own and the sites that may frame it."
        >
          <div className="flex justify-end">
            <Button size="sm" intent="secondary" onClick={handleAddDomain}>
              Add a domain
            </Button>
          </div>
        </SettingRow>
      )}
      {own.map(target => (
        <AddressRow
          key={target.id}
          domain={target.domain}
          summary={target.security ? domainSecurityWords(target.security, sitePolicy) : ''}
          onOpen={handleOpenDomain}
        />
      ))}
    </ViewSection>
  );
};

export default DomainsSecurity;
