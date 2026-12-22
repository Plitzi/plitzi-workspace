import Button from '@plitzi/plitzi-ui/Button';

import MaintenancePanel from './MaintenancePanel';
import SheetFrame from './SheetFrame';
import SheetTabs from './SheetTabs';

import type { SheetTabsProps } from './SheetTabs';

export type MaintenanceSheetProps = {
  onView: SheetTabsProps['onView'];
  onClose: () => void;
};

/** The sheet's maintenance view: the environments, each put under maintenance or opened again — nothing to publish. */
const MaintenanceSheet = ({ onView, onClose }: MaintenanceSheetProps) => (
  <SheetFrame
    footer={
      <div className="flex justify-end">
        <Button size="sm" intent="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    }
  >
    <SheetTabs view="maintenance" onView={onView} />
    <MaintenancePanel />
  </SheetFrame>
);

export default MaintenanceSheet;
