import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import ScriptPolicySection from './components/ScriptPolicySection';
import SiteSecurityFiles from './components/SiteSecurityFiles';

/**
 * What keeps the whole site's visitors safe: its script policy and what it reported, and what the site's document
 * publishes (`security.txt`, dev tools for visitors). What one domain holds its pages to is set with that domain, in
 * Domains.
 */
const SecuritySettings = () => {
  const { data: security, error, mutate } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);

  const { open } = use(ViewNavContext);

  const handleSaved = useCallback(() => void mutate(), [mutate]);

  const handleOpenDomains = useCallback(() => open('domains'), [open]);

  return (
    <ViewPage
      narrow
      title="Security"
      description="What browsers hold every page of your site to, and what it tells whoever looks for a flaw."
    >
      {error !== undefined && !security && (
        <Notice tone="danger">The site’s security could not be read. Reload the builder to try again.</Notice>
      )}
      {security && <ScriptPolicySection security={security} onSaved={handleSaved} />}
      <ViewSection id="domain-security" title="Each domain’s own" rows>
        <SettingRow
          label="Https, script policy and framing"
          description="How far browsers keep to https on a domain of yours, a script policy of its own and the sites that may frame it are set with the rest of that domain."
        >
          <div className="flex justify-end">
            <Button size="sm" intent="secondary" onClick={handleOpenDomains}>
              Open Domains
            </Button>
          </div>
        </SettingRow>
      </ViewSection>
      <SiteSecurityFiles />
    </ViewPage>
  );
};

export default SecuritySettings;
