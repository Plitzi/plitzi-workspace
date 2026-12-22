import AttentionMark from '@pmodules/App/components/AttentionMark';
import ViewNav from '@pmodules/App/components/ViewNav';
import Channels from '@pmodules/Channels';
import { DesignSystemSettings } from '@pmodules/DesignSystem';
import Domains from '@pmodules/Domains';
import { Integrations } from '@pmodules/Notifications';
import Tenants from '@pmodules/Tenants';
import Visitors from '@pmodules/Visitors';

import AdvancedSettings from './components/AdvancedSettings';
import SearchSettings from './components/SearchSettings';
import SecuritySettings from './components/SecuritySettings';
import SettingsOverview from './components/SettingsOverview';
import SignInSettings from './components/SignInSettings';
import SiteSettings from './components/SiteSettings';
import StorageSettings from './components/StorageSettings';
import useSettingsAttention from './useSettingsAttention';

import type { ViewNavGroup, ViewNavSection } from '@pmodules/App/components/ViewNav';

const GROUPS: ViewNavGroup[] = [
  { sections: [{ id: 'overview', label: 'Overview', icon: 'fa-solid fa-house', content: <SettingsOverview /> }] },
  {
    label: 'Your site',
    sections: [
      { id: 'site', label: 'Site', icon: 'fa-solid fa-globe', content: <SiteSettings /> },
      { id: 'search', label: 'Search & AI', icon: 'fa-solid fa-magnifying-glass', content: <SearchSettings /> },
      { id: 'domains', label: 'Domains', icon: 'fa-solid fa-link', content: <Domains /> },
      { id: 'security', label: 'Security', icon: 'fa-solid fa-shield-halved', content: <SecuritySettings /> }
    ]
  },
  {
    label: 'People',
    sections: [
      { id: 'sign-in', label: 'Sign-in', icon: 'fa-solid fa-lock', content: <SignInSettings /> },
      { id: 'people', label: 'People & roles', icon: 'fa-solid fa-user-group', content: <Visitors /> },
      { id: 'tenants', label: 'Tenants', icon: 'fa-solid fa-store', content: <Tenants /> }
    ]
  },
  {
    label: 'Live',
    sections: [{ id: 'realtime', label: 'Realtime', icon: 'fa-solid fa-tower-broadcast', content: <Channels /> }]
  },
  {
    label: 'Team',
    sections: [
      { id: 'notifications', label: 'Webhooks & Slack', icon: 'fa-solid fa-paper-plane', content: <Integrations /> },
      { id: 'design-system', label: 'Design system', icon: 'fa-solid fa-swatchbook', content: <DesignSystemSettings /> }
    ]
  }
];

const FOOTER: ViewNavSection[] = [
  { id: 'storage', label: 'Storage', icon: 'fa-solid fa-box-archive', content: <StorageSettings /> },
  { id: 'advanced', label: 'Advanced', icon: 'fa-solid fa-sliders', content: <AdvancedSettings /> }
];

/**
 * The space's settings, by what a person came to do: how the site introduces itself, what crawlers may read, its
 * domains and what its pages are held to; who signs in, the roles they hold and the tenants it serves; its realtime channels — and, at
 * the foot, what its server code takes of the plan's storage and what few need.
 */
const Settings = () => {
  const attention = useSettingsAttention();
  const withMark = (section: ViewNavSection): ViewNavSection => {
    const said = attention[section.id];

    return said
      ? { ...section, mark: <AttentionMark count={said.count} tone={said.tone} label={said.label} /> }
      : section;
  };
  const groups = GROUPS.map(group => ({ ...group, sections: group.sections.map(withMark) }));

  return <ViewNav name="settings" title="Settings" groups={groups} footer={FOOTER.map(withMark)} />;
};

export default Settings;
