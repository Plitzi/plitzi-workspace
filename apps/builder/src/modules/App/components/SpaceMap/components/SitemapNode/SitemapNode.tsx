import clsx from 'clsx';
import { useCallback } from 'react';

import { SITEMAP_EXCLUSION_WORDS } from '@plitzi/sdk-shared/navigation';

import { PAGES_SECTIONS, SECTION_ICONS } from '../../../AppDirectory/sites';
import SitemapChip, { SitemapAccessChip, SitemapFlagChip } from '../SitemapChip';
import SitemapPath from '../SitemapPath';

import type { SitemapEntry } from '../../types';
import type { MouseEvent, PointerEvent } from 'react';

export type SitemapNodeProps = {
  entry: SitemapEntry;
  selected: boolean;
  dropTarget: boolean;
  /** The page open in the canvas right now. */
  current: boolean;
  onOpen?: (id: string) => void;
  /** A new page, made inside this folder. */
  onAddPage?: (folderId: string) => void;
  /** A new folder, made in this site's group. */
  onAddFolder?: (folderId: string) => void;
  onRemove: (entry: SitemapEntry) => void;
};

/** How many pages a group holds, in it and in its folders. */
const pagesIn = (entry: SitemapEntry): number =>
  entry.type === 'page' ? 1 : entry.children.reduce((total, child) => total + pagesIn(child), 0);

/** How many folders a group holds, in it and in its folders. */
const foldersIn = (entries: SitemapEntry[]): number =>
  entries.reduce((total, child) => total + (child.type === 'folder' ? 1 + foldersIn(child.children) : 0), 0);

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

/** What each site's group says under its name. */
const SITE_SAYS = Object.fromEntries(PAGES_SECTIONS.map(section => [section.id, section.says]));

const ACTION =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg';

const ACTION_DANGER =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ui-fg-subtle hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400';

// The card's buttons are pressed, not dragged: a press on one must not become the start of moving the card.
const keepPress = (e: PointerEvent) => e.stopPropagation();

/** One page or folder of the site: what it is called, where it answers, who may open it and what wraps it. */
const SitemapNode = ({
  entry,
  selected,
  dropTarget,
  current,
  onOpen,
  onAddPage,
  onAddFolder,
  onRemove
}: SitemapNodeProps) => {
  const isFolder = entry.type === 'folder';
  // A site of a space that serves tenants: what is of it hangs from it, and it is no folder anybody made.
  const site = entry.type === 'folder' ? entry.site : undefined;
  // The page of every address nothing else answers, marked as the Pages panel marks it.
  const notFound = entry.type === 'page' && entry.notInSitemap === 'notFound';
  const icon = isFolder ? 'fa-regular fa-folder' : notFound ? 'fa-solid fa-file-circle-question' : 'fa-regular fa-file';
  const removeTitle = isFolder ? 'Remove folder' : 'Remove page';
  const count = entry.type === 'folder' ? entry.children.length : 0;
  const itemsLabel = count === 1 ? '1 item' : `${count} items`;

  const handleRemove = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onRemove(entry);
    },
    [entry, onRemove]
  );

  const handleOpen = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onOpen?.(entry.id);
    },
    [entry.id, onOpen]
  );

  const handleAddPage = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onAddPage?.(entry.id);
    },
    [entry.id, onAddPage]
  );

  const handleAddFolder = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onAddFolder?.(entry.id);
    },
    [entry.id, onAddFolder]
  );

  // A site of a space that serves tenants: a heading over what is of it, as in the Pages panel — never a folder.
  if (site) {
    const pages = pagesIn(entry);
    const folders = entry.type === 'folder' ? foldersIn(entry.children) : 0;

    return (
      <div
        // The heading of its group's frame (`TreeCanvas`' `groups`): words on the frame, no card of its own — the frame
        // says where something dragged would land.
        className="group relative flex h-full flex-col gap-1.5 overflow-hidden rounded-xl border border-transparent py-2 pr-1 pl-1"
        title={SITE_SAYS[site]}
      >
        {/* Room on the right for the canvas' fold button, which sits at a group heading's top right. */}
        <div className="flex items-center gap-2 pr-8">
          <i className={clsx(SECTION_ICONS[site], 'text-ui-fg-muted text-sm')} />
          <span className="text-ui-fg truncate text-[13px] font-bold tracking-wide uppercase">{entry.title}</span>
          <span className="ml-auto flex" onPointerDown={keepPress}>
            {onAddFolder && (
              <button type="button" className={ACTION} title={`New folder in ${entry.title}`} onClick={handleAddFolder}>
                <i className="fa-solid fa-folder-plus text-[11px]" />
              </button>
            )}
            {onAddPage && (
              <button type="button" className={ACTION} title={`New page in ${entry.title}`} onClick={handleAddPage}>
                <i className="fa-solid fa-plus text-[11px]" />
              </button>
            )}
          </span>
        </div>
        <span className="text-ui-fg-muted line-clamp-2 text-xs leading-snug">{SITE_SAYS[site]}</span>
        <span className="text-ui-fg-muted mt-auto text-xs">
          {pages === 0 && folders === 0
            ? 'Nothing here yet — + makes its first page.'
            : [plural(pages, 'page'), ...(folders > 0 ? [plural(folders, 'folder')] : [])].join(' · ')}
        </span>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'group relative flex h-full flex-col gap-2 overflow-hidden rounded-xl border py-3 pr-2 pl-3 shadow-sm transition-[translate,box-shadow,border-color,background-color] duration-200 ease-out hover:shadow-md motion-safe:hover:-translate-y-0.5',
        {
          'border-primary-300 bg-primary-50/60 dark:border-primary-400/50 dark:bg-primary-400/10': dropTarget,
          // A page raised over its group's frame; a folder in amber, its own line too.
          'bg-ui-panel dark:bg-ui-raised border-ui-line-strong hover:border-ui-fg-subtle': !dropTarget && !isFolder,
          'border-amber-300 bg-amber-50 hover:border-amber-400 dark:border-amber-400/35 dark:bg-amber-400/10':
            isFolder && !dropTarget
        }
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={clsx('flex size-8 shrink-0 items-center justify-center rounded-lg text-xs', {
            'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300': isFolder || (notFound && !current),
            'bg-ui-hover text-ui-fg-muted': !isFolder && !notFound && !current,
            'bg-primary-500 dark:bg-primary-400 text-white': current
          })}
        >
          <i className={icon} />
        </span>
        <div className="flex min-w-0 grow flex-col">
          <span className="text-ui-fg truncate text-sm font-semibold" title={entry.title}>
            {entry.title}
          </span>
          <SitemapPath path={entry.path} />
        </div>
        <div
          className={clsx('flex shrink-0 items-center', { 'opacity-0 group-hover:opacity-100': !selected })}
          onPointerDown={keepPress}
        >
          {entry.type === 'page' && onOpen && !current && (
            <button type="button" className={ACTION} title="Open in the canvas" onClick={handleOpen}>
              <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" />
            </button>
          )}
          {isFolder && onAddPage && (
            <button type="button" className={ACTION} title="New page in this folder" onClick={handleAddPage}>
              <i className="fa-solid fa-plus text-[11px]" />
            </button>
          )}
          {selected && (
            <button type="button" className={ACTION_DANGER} title={removeTitle} onClick={handleRemove}>
              <i className="fa-regular fa-trash-can text-[11px]" />
            </button>
          )}
        </div>
      </div>
      <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5 overflow-hidden">
        {entry.type === 'page' && (
          <>
            {current && (
              <SitemapChip
                icon="fa-solid fa-pen"
                className="border-primary-300 bg-primary-500 dark:border-primary-400 dark:bg-primary-400 text-white"
              >
                Editing
              </SitemapChip>
            )}
            {entry.isDefault && (
              <SitemapChip icon="fa-solid fa-house" title="The page the site opens on">
                Home
              </SitemapChip>
            )}
            <SitemapAccessChip page={entry} />
            {entry.layout && (
              <SitemapChip icon="fa-solid fa-border-all" title={`Inside the layout ${entry.layout}`}>
                {entry.layout}
              </SitemapChip>
            )}
            {entry.flag && <SitemapFlagChip gate={entry.flag} />}
            {notFound && (
              <SitemapChip
                icon="fa-solid fa-file-circle-question"
                title="Every address no other page answers lands here, sent with status 404"
                className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
              >
                404 page
              </SitemapChip>
            )}
            {entry.notInSitemap && !notFound && (
              <SitemapChip
                icon="fa-solid fa-eye-slash"
                title={`Not in the site's sitemap.xml: ${SITEMAP_EXCLUSION_WORDS[entry.notInSitemap]}`}
              >
                Not in sitemap
              </SitemapChip>
            )}
          </>
        )}
        {entry.type === 'folder' && <span className="text-ui-fg-muted text-xs">{itemsLabel}</span>}
      </div>
    </div>
  );
};

export default SitemapNode;
