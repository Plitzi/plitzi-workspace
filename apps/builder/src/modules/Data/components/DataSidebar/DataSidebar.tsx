import { useCallback, useMemo, useState } from 'react';

import PanelSearch from '@pmodules/App/components/PanelSearch';
import { FileItem, FolderItem, NewFile, SidebarSection, fileRows, matchesQuery } from '@pmodules/FileTree';

import { dataFileName } from '../../helpers';

export type DataSidebarProps = {
  files: string[];
  selectedFile: string;
  modified: string[];
  /** The files whose text is not JSON yet: marked, as a save would refuse them. */
  broken: string[];
  onSelectFile: (file: string) => void;
  onAddFile: (file: string) => void;
  onRemoveFile: (file: string) => void;
};

/** The data's files as a tree, the one that is open, and adding or removing one. */
const DataSidebar = ({
  files,
  selectedFile,
  modified,
  broken,
  onSelectFile,
  onAddFile,
  onRemoveFile
}: DataSidebarProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const shownFiles = useMemo(() => files.filter(file => matchesQuery(query, file)), [files, query]);
  const rows = useMemo(() => fileRows(shownFiles), [shownFiles]);

  const handleStart = useCallback(() => setIsAdding(true), []);

  const handleStop = useCallback(() => setIsAdding(false), []);

  const handleAdd = useCallback(
    (file: string) => {
      onAddFile(file);
      setIsAdding(false);
    },
    [onAddFile]
  );

  return (
    <aside className="border-ui-line bg-ui-panel/60 flex w-64 shrink-0 flex-col gap-5 overflow-auto border-r p-3">
      <PanelSearch value={query} onChange={setQuery} placeholder="Find a file" />
      {searching && shownFiles.length === 0 && (
        <span className="text-ui-fg-subtle px-1 text-xs">No file is called that.</span>
      )}
      <SidebarSection
        collapsible
        title="Files"
        count={searching ? shownFiles.length : files.length}
        actionTitle="New file"
        onAction={handleStart}
      >
        {isAdding && (
          <NewFile placeholder="shop/products.json" nameOf={dataFileName} onAdd={handleAdd} onCancel={handleStop} />
        )}
        <div className="flex flex-col gap-1">
          {rows.map(row => (
            <div key={`${row.kind}:${row.path}`}>
              {row.kind === 'folder' && <FolderItem name={row.path.split('/').pop() ?? row.path} depth={row.depth} />}
              {row.kind === 'file' && (
                <FileItem
                  path={row.path}
                  name={row.name}
                  depth={row.depth}
                  selected={row.path === selectedFile}
                  modified={modified.includes(row.path) || broken.includes(row.path)}
                  removable
                  onSelect={onSelectFile}
                  onRemove={onRemoveFile}
                />
              )}
            </div>
          ))}
        </div>
      </SidebarSection>
      <p className="text-ui-fg-subtle px-1 text-[11px] leading-relaxed">
        A provider reads a file as <code>/data/&lt;path&gt;</code> on the server; what it reads is in the page it
        renders. Data a page must not carry belongs in a server action: a function reads it with{' '}
        <code>ctx.data(&apos;&lt;path&gt;&apos;)</code>, typed by <code>@data/&lt;path&gt;</code>.
      </p>
    </aside>
  );
};

export default DataSidebar;
