import DesktopWithMobile from '@plitzi/plitzi-ui/icons/DesktopWithMobile';
import { useCallback, use, memo } from 'react';

import AppContext from '@pmodules/App/AppContext';

import HeaderMenu from './HeaderMenu';
import ToolGroup, { ToolButton } from '../ToolGroup';

import type { DisplayMode } from '@plitzi/sdk-shared';

const DEVICES: readonly { mode: DisplayMode; label: string; title: string; icon: string }[] = [
  { mode: 'desktop', label: 'Desktop', title: 'Mode: Desktop', icon: 'fas fa-desktop' },
  { mode: 'tablet', label: 'Tablet', title: 'Mode: Tablet', icon: 'fas fa-tablet-alt' },
  { mode: 'mobile', label: 'Mobile', title: 'Mode: Mobile', icon: 'fas fa-mobile-alt' }
];

/**
 * The device the canvas is drawn for, and the mobile layout beside it: each a button where the header has room (from
 * 1920 px), one menu under the device's icon where it has not — the header was past the window from 1440 down.
 */
const DisplayModeButtons = () => {
  const { displayMode, setDisplayMode, mobilePreview, setMobilePreview } = use(AppContext);

  const handleMobilePreview = useCallback(() => setMobilePreview(state => !state), [setMobilePreview]);

  const current = DEVICES.find(device => device.mode === displayMode) ?? DEVICES[0];

  return (
    <>
      <HeaderMenu
        id="header-devices"
        label={`Device: ${current.label}`}
        align="start"
        triggerClassName="bg-ui-raised text-ui-fg hover:bg-ui-hover aria-expanded:bg-ui-hover flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm transition-colors min-[1920px]:hidden"
        trigger={
          <>
            <i className={current.icon} />
            <span className="max-[1399px]:hidden">{current.label}</span>
            {mobilePreview && <DesktopWithMobile className="size-4.5 shrink-0" />}
            <i className="fa-solid fa-chevron-down text-[9px] opacity-60 max-[1279px]:hidden" />
          </>
        }
        sections={[
          {
            label: 'Device',
            items: DEVICES.map(device => ({
              id: `header-device-${device.mode}`,
              label: device.label,
              icon: device.icon,
              checked: displayMode === device.mode,
              onSelect: () => setDisplayMode(device.mode)
            }))
          },
          {
            items: [
              {
                id: 'header-device-mobile-beside',
                label: 'Mobile layout beside the canvas',
                icon: 'fa-solid fa-mobile-screen',
                checked: mobilePreview,
                onSelect: handleMobilePreview
              }
            ]
          }
        ]}
      />
      <ToolGroup label="Device" className="hidden min-[1920px]:flex">
        <ToolButton
          title="Show the mobile layout beside the canvas"
          active={mobilePreview}
          onClick={handleMobilePreview}
        >
          <DesktopWithMobile className="size-4.5" />
        </ToolButton>
        {DEVICES.map(device => (
          <ToolButton
            key={device.mode}
            icon={device.icon}
            title={device.title}
            active={displayMode === device.mode}
            onClick={() => setDisplayMode(device.mode)}
          />
        ))}
      </ToolGroup>
    </>
  );
};

export default memo(DisplayModeButtons);
