import Accounts from '@pmodules/Accounts';
import Channels from '@pmodules/Channels';
import Tenants from '@pmodules/Tenants';
import Visitors from '@pmodules/Visitors';

import GeneralSettings from './GeneralSettings';
import SharingSettings from './SharingSettings';
import PanelSections from '../../components/PanelSections';

import type { PanelSection } from '../../components/PanelSections';

const SECTIONS: [PanelSection, ...PanelSection[]] = [
  { id: 'general', label: 'General', content: <GeneralSettings /> },
  { id: 'sharing', label: 'Sharing', content: <SharingSettings /> },
  { id: 'visitors', label: 'Visitors', content: <Visitors /> },
  { id: 'accounts', label: 'Accounts', content: <Accounts /> },
  { id: 'tenants', label: 'Tenants', content: <Tenants /> },
  { id: 'realtime', label: 'Realtime', content: <Channels /> }
];

/**
 * The space's settings, who it is where a link to it shows (Sharing), who may visit it — the roles it declares and who
 * holds them — whether it signs its people in with accounts of its own, the businesses it serves, and its realtime
 * channels.
 */
const ContainerSettings = () => (
  <div className="bg-ui-panel flex min-h-0 grow basis-0 flex-col">
    <PanelSections name="settings" sections={SECTIONS} variant="page" />
  </div>
);

export default ContainerSettings;
