import ViewPage from '@pmodules/App/components/ViewPage';
import { ENVIRONMENT_META } from '@pmodules/App/helpers/environments';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import { reportsOn } from '../../security';
import ContentSecurityPolicy from './components/ContentSecurityPolicy';
import DomainAutomation from './components/DomainAutomation';
import DomainDns from './components/DomainDns';
import DomainHosting from './components/DomainHosting';
import DomainSecurity from './components/DomainSecurity';
import OwnAddress from './components/OwnAddress';
import RemoveDomain from './components/RemoveDomain';
import ResponseHeadersSection from './components/ResponseHeadersSection';

import type { SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

export type DomainDetailProps = {
  target: SpaceTarget;
  catalog: SpaceTargets;
  onBack: () => void;
  onChanged: () => void;
  onRemoved: () => void;
};

/**
 * Everything of one address, in one page: its DNS records, where it is served, what runs it unattended, its script
 * policy and the reports of its own pages, its https and framing, and taking it off. The Plitzi address is Plitzi's
 * to secure: it says what Plitzi holds it to, none of it to set.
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
          ? 'Your Plitzi address: it always shows your latest saved edits.'
          : `Serves ${ENVIRONMENT_META[target.environment].label.toLowerCase()}. To publish a version to it, use Publish in the header.`
      }
    >
      {target.ownAddress && <OwnAddress policy={security?.plitziCspMode} />}
      {own && <DomainDns target={target} onChecked={onChanged} />}
      {own && <DomainHosting key={target.mode} target={target} catalog={catalog} onSaved={onChanged} />}
      {own && (
        <DomainAutomation target={target} lockedBy={locked('deployAutomation')?.requires} onChanged={onChanged} />
      )}
      {target.security && <DomainSecurity domain={target.domain} security={target.security} onSaved={onChanged} />}
      {target.security && security && (
        <ContentSecurityPolicy
          domain={target.domain}
          cspMode={target.security.cspMode}
          contentSecurity={target.security.contentSecurity}
          defaultMode={security.serverCspMode}
          reports={reportsOn(security.reports, target.domain)}
          onSaved={onChanged}
        />
      )}
      {target.security && (
        <ResponseHeadersSection domain={target.domain} kept={target.security.headers} onSaved={onChanged} />
      )}
      {!target.ownAddress && <RemoveDomain domain={target.domain} onRemoved={onRemoved} />}
    </ViewPage>
  );
};

export default DomainDetail;
