import ContainerCollapsable from '@plitzi/plitzi-ui/ContainerCollapsable';
import Flex from '@plitzi/plitzi-ui/Flex';
import Icon from '@plitzi/plitzi-ui/Icon';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Text from '@plitzi/plitzi-ui/Text';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { useCallback, use, useMemo, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { folderTenantOf } from '@plitzi/sdk-shared/tenants';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import AttentionMark from '@pmodules/App/components/AttentionMark';
import PageFolderForm, { pageFolderOf } from '@pmodules/App/models/PageFolderForm';

import DirectoryItem from './DirectoryItem';
import { draggedOf, isPagesDrag, startDrag } from './dragPages';
import { folderIssues, PageIssuesContext } from './pageIssues';
import { folderProtection } from './protection';
import SiteMark from './SiteMark';
import { SECTION_ICONS, sectionOfTenant, siteMarkOf } from './sites';
import useMovePages from '../../hooks/useMovePages';

import type { PagesSection } from './sites';
import type { PageFolder, Element } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { PageFolderFormValues } from '@pmodules/App/models/PageFolderForm';
import type { DragEvent, MouseEvent, ReactNode } from 'react';

export type DirectoryProps = {
  id?: string;
  name?: string;
  slug?: string;
  parentId?: string;
  /** The folders shown — the site's, in a space that serves tenants. */
  pageFolders?: PageFolder[];
  /** Every folder of the space: whom a page is served to is read through them. */
  allFolders?: PageFolder[];
  tenant?: PageTenant;
  elements?: Element[];
  /**
   * The section of the Pages panel it is in, in a space that serves tenants: what is listed here apart from its own
   * site — a page of one site in a folder both share — says its site.
   */
  section?: PagesSection;
  /** What its open or closed state is kept under: a section's root is `''` like the others, and kept apart. */
  collapseId?: string;
  /** A root's own action: something new in its section — a page, a folder or a layout. */
  onAdd?: (kind: 'page' | 'folder' | 'layout') => void;
  /** What a section is, said where its name is pointed at. */
  hint?: string;
  /** Shown at the top of what it holds: a section's own controls. */
  prepend?: ReactNode;
  isRootFolder?: boolean;
  currentPageId?: string;
  nestedLevel?: number;
  isCollapsed?: (folderId: string) => boolean;
  onCollapse?: (folderId: string, collapsed: boolean) => void;
};

/** A press that stays where it was made: the menu's button, inside a heading that folds on a press. */
const stopPress = (e: { stopPropagation: () => void }) => e.stopPropagation();

const Directory = ({
  id = '',
  name = '',
  slug = '',
  parentId,
  isRootFolder = false,
  currentPageId,
  nestedLevel = 0,
  pageFolders,
  allFolders = pageFolders,
  tenant,
  elements,
  section,
  collapseId = id,
  onAdd,
  hint,
  prepend,
  isCollapsed,
  onCollapse
}: DirectoryProps) => {
  const { showModal, showDialog } = useModal();
  const { addToast } = useToast();
  const { eventBridge } = use(EventBridgeContext);
  const items = useMemo(
    () => (elements ?? []).filter(({ attributes }) => attributes.folder === id || (!attributes.folder && !id)),
    [elements, id]
  );
  const directories = useMemo(
    () =>
      (pageFolders ?? [])
        .filter(folder => folder.parentId === id || (!folder.parentId && !id))
        .sort((folderA, folderB) => (folderA.name > folderB.name ? 1 : -1)),
    [id, pageFolders]
  );
  const collapsed = isCollapsed?.(collapseId) ?? true;
  const protection = useMemo(
    () => (isRootFolder ? undefined : folderProtection(id, pageFolders ?? [], elements ?? [])),
    [isRootFolder, id, pageFolders, elements]
  );
  const byPage = use(PageIssuesContext);
  const issues = useMemo(
    () => (isRootFolder ? undefined : folderIssues(id, pageFolders ?? [], elements ?? [], byPage)),
    [isRootFolder, id, pageFolders, elements, byPage]
  );
  const handleCollapse = useCallback((value: boolean) => onCollapse?.(collapseId, value), [onCollapse, collapseId]);
  const { moveElement, moveFolder } = useMovePages();
  const [over, setOver] = useState(false);
  const handleDragStart = useCallback(
    (e: DragEvent) => {
      e.stopPropagation();
      startDrag(e, { kind: 'folder', id });
    },
    [id]
  );
  const handleDragOver = useCallback((e: DragEvent) => {
    if (!isPagesDrag(e)) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    setOver(true);
  }, []);
  const handleDragLeave = useCallback((e: DragEvent) => {
    if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) {
      setOver(false);
    }
  }, []);
  const handleDrop = useCallback(
    (e: DragEvent) => {
      const dragged = draggedOf(e);
      setOver(false);
      if (!dragged) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      // A section's root is its site; any other root is the top level, a folder itself.
      const to = isRootFolder ? (section ? { site: section } : { folder: '' }) : { folder: id };
      if (dragged.kind === 'element') {
        moveElement(dragged.id, to);
      } else {
        moveFolder(dragged.id, to);
      }
    },
    [isRootFolder, section, id, moveElement, moveFolder]
  );
  // A folder of one site in a section of another — inside a folder both share — says which.
  const folderMark = useMemo(() => {
    if (!section || isRootFolder) {
      return undefined;
    }

    const own = sectionOfTenant(folderTenantOf(id, allFolders ?? []));

    return own === section || own === 'shared' ? undefined : own;
  }, [section, isRootFolder, id, allFolders]);

  const handleClickSettings = useCallback(
    async (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const response = await showModal<PageFolderFormValues>(
        <Modal.Header>
          <h4>Update Page Folder</h4>
        </Modal.Header>,
        ({ onSubmit, onClose }) => (
          <Modal.Body>
            <PageFolderForm
              onClose={onClose}
              onSubmit={onSubmit}
              pageFolders={(pageFolders ?? []).filter(folder => folder.id !== id)}
              name={name}
              slug={slug}
              parentId={parentId}
              {...(tenant ? { tenant } : {})}
              servesBusinesses={section !== undefined}
            />
          </Modal.Body>
        )
      );

      if (response) {
        void eventBridge.emit('main', 'schemaUpdatePageFolder', pageFolderOf(id, response));
      }
    },
    [pageFolders, id, name, slug, parentId, tenant, section, showModal, eventBridge]
  );

  // A page, then a folder, then a layout: what a visitor opens first, the chrome around it last.
  const pagesHere = useMemo(() => items.filter(item => item.definition.type !== 'layoutContainer'), [items]);
  const layoutsHere = useMemo(() => items.filter(item => item.definition.type === 'layoutContainer'), [items]);
  const isSection = isRootFolder && section !== undefined;
  const pageCount = useMemo(
    () => (isSection ? (elements ?? []).filter(element => element.definition.type === 'page').length : 0),
    [isSection, elements]
  );

  const titleMemo = useMemo(
    () =>
      isSection ? (
        // A section of the panel, not a folder: a heading over its site, with how many pages it has.
        <Flex items="center" gap={2} grow title={hint}>
          <Icon size="xs" intent="custom" icon={SECTION_ICONS[section]} className="text-ui-fg-subtle" />
          <Text size="xs" weight="semibold" className="text-ui-fg-subtle tracking-wide uppercase">
            {name}
          </Text>
          <span className="text-ui-fg-subtle bg-ui-raised rounded px-1.5 text-[10px] leading-4 tabular-nums">
            {pageCount}
          </span>
        </Flex>
      ) : (
        <Flex justify="between" grow style={{ paddingLeft: nestedLevel * 12 }}>
          <Flex items="center" gap={2}>
            {isRootFolder && section ? (
              <Icon size="xs" intent="custom" icon={SECTION_ICONS[section]} />
            ) : collapsed ? (
              <Icon size="xs" intent="custom" icon="fa-solid fa-folder" />
            ) : (
              <Icon size="xs" intent="custom" icon="fa-regular fa-folder-open" />
            )}
            <Text size="sm" weight={isRootFolder && !section ? 'bold' : 'medium'}>
              {name}
            </Text>
            {folderMark && <SiteMark section={folderMark} />}
            {protection && (
              <Icon
                size="xs"
                intent="custom"
                icon="fa-solid fa-lock"
                title={protection.says}
                role="img"
                aria-label={protection.says}
                // Every page in it, as a page's own lock; some of them, fainter.
                className={protection.whole ? 'text-ui-fg-subtle shrink-0' : 'text-ui-fg-subtle shrink-0'}
              />
            )}
            {issues && (
              <AttentionMark
                count={issues.count}
                tone={issues.broken ? 'danger' : 'caution'}
                label={`${String(issues.count)} ${issues.count === 1 ? 'thing' : 'things'} to look at in its pages`}
              />
            )}
          </Flex>
        </Flex>
      ),
    [name, nestedLevel, collapsed, protection, issues, isRootFolder, section, folderMark, isSection, hint, pageCount]
  );

  const handleClickRemoveFolder = useCallback(
    async (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (!pageFolders?.find(pageFolder => pageFolder.id === id)) {
        return;
      }

      if (items.length > 0 || directories.length > 0) {
        addToast("You can't remove this folder with elements or folders", {
          appeareance: 'warning',
          autoDismiss: true,
          placement: 'top-right'
        });

        return;
      }

      const response = await showDialog(
        <Modal.Header>
          <h4>Remove folder</h4>
        </Modal.Header>,
        <Modal.Body>
          <h4>Do you want to remove this item ?</h4>
        </Modal.Body>,
        undefined,
        { size: 'sm' },
        id
      );

      if (response) {
        void eventBridge.emit('main', 'schemaRemovePageFolder', id);
      }
    },
    [pageFolders, items.length, directories, showDialog, id, addToast, eventBridge]
  );

  return (
    // Anywhere in a folder — or a site — takes what is dropped on it; the innermost one under the pointer is the one.
    <div
      className={clsx('rounded-md', over && 'bg-primary-500/5 ring-primary-500 ring-1')}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      {...(!isRootFolder ? { draggable: true, onDragStart: handleDragStart } : {})}
    >
      <ContainerCollapsable collapsed={collapsed} onChange={handleCollapse} gap={1}>
        <ContainerCollapsable.Header
          placement="right"
          iconCollapsed={<Icon size="sm" icon="fa-solid fa-angle-right" />}
          iconExpanded={<Icon size="sm" icon="fa-solid fa-angle-down" />}
          className={{ header: 'group py-0' }}
          title={titleMemo}
        >
          {isRootFolder && onAdd && (
            // A press on the menu is the menu's, not the heading's: it would fold the section too.
            <span onClick={stopPress} onKeyDown={stopPress} role="presentation">
              <HeaderMenu
                id={`new-in-${collapseId}`}
                label={`New in ${name}`}
                align="end"
                trigger={<i className="fa-solid fa-plus text-xs" />}
                triggerClassName="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-6 items-center justify-center rounded-md"
                sections={[
                  {
                    items: [
                      {
                        id: `${collapseId}-page`,
                        label: 'Page',
                        icon: 'fa-solid fa-file',
                        onSelect: () => onAdd('page')
                      },
                      {
                        id: `${collapseId}-folder`,
                        label: 'Folder',
                        icon: 'fa-solid fa-folder',
                        onSelect: () => onAdd('folder')
                      },
                      {
                        id: `${collapseId}-layout`,
                        label: 'Layout',
                        detail: 'The frame its pages render in',
                        icon: 'fa-solid fa-border-all',
                        onSelect: () => onAdd('layout')
                      }
                    ]
                  }
                ]}
              />
            </span>
          )}
          {!isRootFolder && (
            // Under the pointer only, as a page's are: six folders' red bins at rest were the loudest thing in the tree.
            <Flex gap={2} items="center" className="hidden group-hover:flex">
              <Icon size="xs" icon="fa-solid fa-gear" cursor="pointer" title="Settings" onClick={handleClickSettings} />
              <Icon
                size="xs"
                icon="fas fa-trash-alt"
                cursor="pointer"
                intent="danger"
                title="Remove folder"
                onClick={handleClickRemoveFolder}
              />
            </Flex>
          )}
        </ContainerCollapsable.Header>
        <ContainerCollapsable.Content gap={1}>
          {prepend}
          {pagesHere.map(item => (
            <DirectoryItem
              key={item.id}
              element={item}
              active={item.id === currentPageId}
              nestedLevel={nestedLevel + 1}
              path={getPageFullPath({ [item.id]: item }, allFolders ?? [], item.id, true)}
              {...(section ? { siteMark: siteMarkOf(item, allFolders ?? [], section) } : {})}
            />
          ))}
          {directories.length > 0 &&
            directories.map(directory => (
              <Directory
                key={directory.id}
                {...directory}
                slug={directory.slug}
                currentPageId={currentPageId}
                parentId={id}
                pageFolders={pageFolders}
                allFolders={allFolders}
                elements={elements}
                nestedLevel={nestedLevel + 1}
                {...(section ? { section } : {})}
                isCollapsed={isCollapsed}
                onCollapse={onCollapse}
              />
            ))}
          {layoutsHere.map(item => (
            <DirectoryItem
              key={item.id}
              element={item}
              active={item.id === currentPageId}
              nestedLevel={nestedLevel + 1}
              {...(section ? { siteMark: siteMarkOf(item, allFolders ?? [], section) } : {})}
            />
          ))}
          {isSection && items.length === 0 && directories.length === 0 && (
            <Text size="xs" className="text-ui-fg-subtle px-1 py-1">
              Nothing here yet — + makes its first page.
            </Text>
          )}
        </ContainerCollapsable.Content>
      </ContainerCollapsable>
    </div>
  );
};

export default Directory;
