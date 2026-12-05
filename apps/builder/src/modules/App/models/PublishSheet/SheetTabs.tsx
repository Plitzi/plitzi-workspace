import clsx from 'clsx';

/** The sheet's views, at its top: publishing, what was published where, and maintenance. */
export type SheetView = 'publish' | 'history' | 'maintenance';

export type SheetTabsProps = {
  view: SheetView;
  onPublish: () => void;
  onHistory: () => void;
  onMaintenance: () => void;
};

const TAB = 'rounded px-3 py-1 transition-colors';
const ON = 'bg-ui-panel text-ui-fg shadow-sm';
const OFF = 'text-ui-fg-subtle hover:text-ui-fg';

const SheetTabs = ({ view, onPublish, onHistory, onMaintenance }: SheetTabsProps) => (
  <div role="tablist" aria-label="View" className="bg-ui-raised flex self-start rounded-md p-0.5 text-xs">
    <button
      type="button"
      role="tab"
      aria-selected={view === 'publish'}
      className={clsx(TAB, view === 'publish' ? ON : OFF)}
      onClick={onPublish}
    >
      Publish
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={view === 'history'}
      className={clsx(TAB, view === 'history' ? ON : OFF)}
      onClick={onHistory}
    >
      History
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={view === 'maintenance'}
      className={clsx(TAB, view === 'maintenance' ? ON : OFF)}
      onClick={onMaintenance}
    >
      Maintenance
    </button>
  </div>
);

export default SheetTabs;
