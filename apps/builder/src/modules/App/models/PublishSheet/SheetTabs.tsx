import ViewTabs from '@pmodules/App/components/ViewTabs';

/** The sheet's views, at its top: publishing, what was published where, and maintenance. */
export type SheetView = 'publish' | 'history' | 'maintenance';

const TABS: readonly { id: SheetView; label: string }[] = [
  { id: 'publish', label: 'Publish' },
  { id: 'history', label: 'History' },
  { id: 'maintenance', label: 'Maintenance' }
];

export type SheetTabsProps = {
  view: SheetView;
  onView: (view: SheetView) => void;
};

const SheetTabs = ({ view, onView }: SheetTabsProps) => (
  <div className="w-fit shrink-0">
    <ViewTabs label="View" tabs={TABS} selected={view} onSelect={onView} />
  </div>
);

export default SheetTabs;
