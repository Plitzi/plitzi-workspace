import ViewPage from '@pmodules/App/components/ViewPage';
import { ENVIRONMENT_META } from '@pmodules/App/helpers/environments';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { sitePolicyOf } from '@pmodules/Settings/components/SecuritySettings/helpers';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import DomainAutomation from './components/DomainAutomation';
import DomainDns from './components/DomainDns';
import DomainHosting from './components/DomainHosting';
import DomainSecurity from './components/DomainSecurity';
import RemoveDomain from './components/RemoveDomain';

import type { SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

export type DomainDetailProps = {
  target: SpaceTarget;
  catalog: SpaceTargets;
  onBack: () => void;
  onChanged: () => void;
  onRemoved: () => void;
};

/**
 * Everything of one domain, in one page: its DNS records, where it is served, what runs it unattended, what its pages
 * are held to, and taking it off. The space's own address shows only what it is: it serves the draft, as Plitzi sets.
 */
const DomainDetail = ({ target, catalog, onBack, onChanged, onRemoved }: DomainDetailProps) => {
  const { locked } = useSpaceEntitlements();
  const { data: security } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);
  const own = !target.plitziOwned;

  return (
    <ViewPage
      narrow
      onBack={onBack}
      backLabel="All domains"
      title={target.domain}
      description={
        target.ownAddress
          ? 'Your Plitzi address: it always shows your latest saved edits, and Plitzi holds its settings.'
          : `Serves ${ENVIRONMENT_META[target.environment].label.toLowerCase()}. Publish a version to it from Publish, in the header.`
      }
    >
      {own && <DomainDns target={target} onChecked={onChanged} />}
      {own && <DomainHosting key={target.mode} target={target} catalog={catalog} onSaved={onChanged} />}
      {own && (
        <DomainAutomation target={target} lockedBy={locked('deployAutomation')?.requires} onChanged={onChanged} />
      )}
      {target.security && security && (
        <DomainSecurity
          domain={target.domain}
          security={target.security}
          sitePolicy={sitePolicyOf(security.scriptPolicy, security.serverScriptPolicy)}
          onSaved={onChanged}
        />
      )}
      {!target.ownAddress && <RemoveDomain domain={target.domain} onRemoved={onRemoved} />}
    </ViewPage>
  );
};

export default DomainDetail;
