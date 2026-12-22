import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import DomainsSecurity from './components/DomainsSecurity';
import SiteSecurityFiles from './components/SiteSecurityFiles';

/**
 * What keeps the site's visitors safe, at a glance: each address's Content-Security-Policy, https and framing — each set on its
 * page in Domains — and what the site's document publishes (`security.txt`, dev tools for visitors).
 */
const SecuritySettings = () => {
  const { data: security, error } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);

  return (
    <ViewPage
      narrow
      title="Security"
      description="The security rules browsers apply to each address of your site, and where to report a flaw."
    >
      {error !== undefined && !security && (
        <Notice tone="danger">The site’s security could not be loaded. Reload the builder to try again.</Notice>
      )}
      {security && <DomainsSecurity plitziMode={security.plitziCspMode} defaultMode={security.serverCspMode} />}
      <SiteSecurityFiles />
    </ViewPage>
  );
};

export default SecuritySettings;
