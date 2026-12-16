import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import { sitePolicyOf } from '@pmodules/Domains/security';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import DomainsSecurity from './components/DomainsSecurity';
import SiteSecurityFiles from './components/SiteSecurityFiles';

/**
 * What keeps the site's visitors safe, at a glance: each address's script policy, https and framing — each set on its
 * page in Domains — and what the site's document publishes (`security.txt`, dev tools for visitors).
 */
const SecuritySettings = () => {
  const { data: security, error } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);

  return (
    <ViewPage
      narrow
      title="Security"
      description="What browsers hold each address of your site to, and what it tells whoever looks for a flaw."
    >
      {error !== undefined && !security && (
        <Notice tone="danger">The site’s security could not be read. Reload the builder to try again.</Notice>
      )}
      {security && <DomainsSecurity sitePolicy={sitePolicyOf(security.scriptPolicy, security.serverScriptPolicy)} />}
      <SiteSecurityFiles />
    </ViewPage>
  );
};

export default SecuritySettings;
