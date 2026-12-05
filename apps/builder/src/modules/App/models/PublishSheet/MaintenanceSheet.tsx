import Button from '@plitzi/plitzi-ui/Button';

import MaintenancePanel from './MaintenancePanel';
import SheetFrame from './SheetFrame';
import SheetTabs from './SheetTabs';

export type MaintenanceSheetProps = {
  onPublish: () => void;
  onHistory: () => void;
  onClose: () => void;
};

/** The sheet's maintenance view: the environments, each put under maintenance or opened again — nothing to publish. */
const MaintenanceSheet = ({ onPublish, onHistory, onClose }: MaintenanceSheetProps) => (
  <SheetFrame
    footer={
      <div className="flex justify-end">
        <Button size="sm" intent="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    }
  >
    <SheetTabs view="maintenance" onPublish={onPublish} onHistory={onHistory} onMaintenance={onPublish} />
    <MaintenancePanel />
  </SheetFrame>
);

export default MaintenanceSheet;
