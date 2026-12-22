import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useEffect, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { OPEN_DOMAIN_KEY } from '@pmodules/App/hooks/useOpenSettings';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';

import AddDomain from './components/AddDomain';
import DomainDetail from './components/DomainDetail';
import DomainRow from './components/DomainRow';

/**
 * The space's domains, each with everything of its own in one place — its DNS, where it is served, its automation and
 * security — and a new one added. Publishing a version to one stays in Publish, in the header.
 */
const Domains = () => {
  const { targets: catalog, loading, refresh } = useSpaceTargets();
  // A domain another part of the builder asked to open (Publish's settings of one): taken once, so Domains opened from
  // its menu or a link is the list again.
  const [asked, setAsked] = useStorage<string>(OPEN_DOMAIN_KEY, '');
  const [openDomain, setOpenDomain] = useState(asked);
  const targets = catalog?.targets ?? [];
  const opened = targets.find(target => target.domain === openDomain);

  useEffect(() => {
    if (asked) {
      setOpenDomain(asked);
      setAsked('');
    }
  }, [asked, setAsked]);

  const handleOpen = useCallback((domain: string) => setOpenDomain(domain), []);

  const handleBack = useCallback(() => setOpenDomain(''), []);

  const handleChanged = useCallback(() => void refresh(), [refresh]);

  const handleAdded = useCallback(
    (domain: string) => {
      setOpenDomain(domain);
      void refresh();
    },
    [refresh]
  );

  const handleRemoved = useCallback(() => {
    setOpenDomain('');
    void refresh();
  }, [refresh]);

  if (opened && catalog) {
    return (
      <DomainDetail
        key={opened.domain}
        target={opened}
        catalog={catalog}
        onBack={handleBack}
        onChanged={handleChanged}
        onRemoved={handleRemoved}
      />
    );
  }

  return (
    <ViewPage
      narrow
      title="Domains"
      description="The addresses of your site: your Plitzi address and your own domains. Open one to change its settings."
    >
      <AddDomain onAdded={handleAdded} />
      <ViewSection id="domains" title="Your domains" rows>
        {loading && targets.length === 0 && (
          <span className="text-ui-fg-subtle px-5 py-4 text-xs">Reading the domains…</span>
        )}
        {!loading && targets.length === 0 && (
          <EmptyState icon="fa-solid fa-link" title="No domains yet" description="Add one above." />
        )}
        {targets.length > 0 && (
          <ul aria-label="Your domains" className="divide-ui-line flex flex-col divide-y">
            {targets.map(target => (
              <DomainRow key={target.id} target={target} onOpen={handleOpen} />
            ))}
          </ul>
        )}
      </ViewSection>
    </ViewPage>
  );
};

export default Domains;
