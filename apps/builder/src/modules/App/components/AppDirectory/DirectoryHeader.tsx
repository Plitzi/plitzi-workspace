import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import PanelToolbar from '@pmodules/App/components/PanelToolbar';

import useCreatePages from '../../hooks/useCreatePages';
import useSitemapOpen from '../../hooks/useSitemapOpen';

import type { MadeIn } from '../../hooks/useCreatePages';

const DirectoryHeader = () => {
  const { servesBusinesses, addPage, addLayout, addFolder } = useCreatePages();
  const [sitemapOpen, setSitemapOpen] = useSitemapOpen();
  // Made from the top, a page of a space that serves businesses is of the space's own site until its form says another.
  const madeIn = useMemo<MadeIn>(() => (servesBusinesses ? { tenant: 'none' } : {}), [servesBusinesses]);

  const handleClickAddPage = useCallback(() => void addPage(madeIn), [addPage, madeIn]);
  const handleClickAddLayout = useCallback(() => void addLayout(madeIn), [addLayout, madeIn]);
  const handleClickAddPageFolder = useCallback(() => void addFolder(madeIn), [addFolder, madeIn]);
  const handleClickSitemap = useCallback(() => setSitemapOpen(open => !open), [setSitemapOpen]);

  const sitemapIcon = sitemapOpen ? 'fa-solid fa-pen-ruler' : 'fa-solid fa-sitemap';
  const sitemapTitle = sitemapOpen ? 'Back to the canvas' : 'See the pages as a map';

  return (
    <div className="border-ui-line-strong flex flex-col gap-2 border-b pb-3">
      <PanelToolbar action={{ label: 'New page', onClick: handleClickAddPage }} />
      <div className="flex gap-2">
        <Button
          intent="secondary"
          size="xs"
          className="grow basis-0"
          iconPlacement="before"
          onClick={handleClickAddLayout}
        >
          <Button.Icon icon="fa-solid fa-border-all" />
          New layout
        </Button>
        <Button
          intent="secondary"
          size="xs"
          className="grow basis-0"
          iconPlacement="before"
          onClick={handleClickAddPageFolder}
        >
          <Button.Icon icon="fa-solid fa-folder-plus" />
          New folder
        </Button>
        {/* A way of looking at the pages, not something made: an icon apart from what creates. */}
        <Button intent="secondary" size="xs" title={sitemapTitle} onClick={handleClickSitemap}>
          <Button.Icon icon={sitemapIcon} />
        </Button>
      </div>
    </div>
  );
};

export default DirectoryHeader;
