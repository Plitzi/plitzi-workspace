import { useCallback } from 'react';

import ViewPage from '@pmodules/App/components/ViewPage';
import { ENVIRONMENT_META } from '@pmodules/App/helpers/environments';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import { reportsOn } from '../../security';
import ContentSources from './components/ContentSources';
import DomainAutomation from './components/DomainAutomation';
import DomainDns from './components/DomainDns';
import DomainHosting from './components/DomainHosting';
import DomainSecurity from './components/DomainSecurity';
import OwnAddress from './components/OwnAddress';
import RemoveDomain from './components/RemoveDomain';
import ResponseHeadersSection from './components/ResponseHeadersSection';
import ScriptPolicy from './components/ScriptPolicy';

import type { SpaceScriptPolicy, SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';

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
  const { mutate } = useBuilderNetwork();
  const { data: security } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);
  const own = !target.plitziOwned;

  const handleSaveDomainPolicy = useCallback(
    async (scriptPolicy: SpaceScriptPolicy | null) => {
      const response = await mutate('SpaceSetDomainSecurity', { domain: target.domain, scriptPolicy }, true, false);
      if (!response.result) {
        return messageOf(response.error, 'It was not saved.');
      }

      onChanged();

      return undefined;
    },
    [mutate, onChanged, target.domain]
  );

  return (
    <ViewPage
      narrow
      onBack={onBack}
      backLabel="All domains"
      title={target.domain}
      description={
        target.ownAddress
          ? 'Your Plitzi address: it always shows your latest saved edits.'
          : `Serves ${ENVIRONMENT_META[target.environment].label.toLowerCase()}. Publish a version to it from Publish, in the header.`
      }
    >
      {target.ownAddress && <OwnAddress policy={security?.serverScriptPolicy} />}
      {own && <DomainDns target={target} onChecked={onChanged} />}
      {own && <DomainHosting key={target.mode} target={target} catalog={catalog} onSaved={onChanged} />}
      {own && (
        <DomainAutomation target={target} lockedBy={locked('deployAutomation')?.requires} onChanged={onChanged} />
      )}
      {target.security && security && (
        <ScriptPolicy
          domain={target.domain}
          kept={target.security.scriptPolicy}
          inherited={{
            label: 'Plitzi’s default',
            description: 'Whatever Plitzi holds its own addresses to.',
            policy: security.serverScriptPolicy
          }}
          reports={reportsOn(security.reports, target.domain)}
          onSave={handleSaveDomainPolicy}
        />
      )}
      {target.security && <DomainSecurity domain={target.domain} security={target.security} onSaved={onChanged} />}
      {target.security && (
        <ContentSources domain={target.domain} kept={target.security.contentSecurity} onSaved={onChanged} />
      )}
      {target.security && (
        <ResponseHeadersSection domain={target.domain} kept={target.security.headers} onSaved={onChanged} />
      )}
      {!target.ownAddress && <RemoveDomain domain={target.domain} onRemoved={onRemoved} />}
    </ViewPage>
  );
};

export default DomainDetail;
