import { useCallback, useMemo } from 'react';

import PanelToolbar from '@pmodules/App/components/PanelToolbar';

import useCreatePages from '../../hooks/useCreatePages';

import type { MadeIn } from '../../hooks/useCreatePages';
import type { ReactNode } from 'react';

export type DirectoryHeaderProps = {
  /** The panel's search. */
  children: ReactNode;
};

/** The top of the Pages panel, one row: what finds a page, then what makes a folder, a layout and — the primary — a page. */
const DirectoryHeader = ({ children }: DirectoryHeaderProps) => {
  const { servesBusinesses, addPage, addLayout, addFolder } = useCreatePages();
  // Made from the top, a page of a space that serves tenants is of the space's own site until its form says another.
  const madeIn = useMemo<MadeIn>(() => (servesBusinesses ? { tenant: 'none' } : {}), [servesBusinesses]);

  const handleClickAddPage = useCallback(() => void addPage(madeIn), [addPage, madeIn]);
  const handleClickAddLayout = useCallback(() => void addLayout(madeIn), [addLayout, madeIn]);
  const handleClickAddPageFolder = useCallback(() => void addFolder(madeIn), [addFolder, madeIn]);

  return (
    <PanelToolbar
      secondary={[
        { label: 'New folder', icon: 'fa-solid fa-folder-plus', onClick: handleClickAddPageFolder },
        { label: 'New layout', icon: 'fa-solid fa-border-all', onClick: handleClickAddLayout }
      ]}
      action={{ label: 'New page', onClick: handleClickAddPage }}
    >
      {children}
    </PanelToolbar>
  );
};

export default DirectoryHeader;
