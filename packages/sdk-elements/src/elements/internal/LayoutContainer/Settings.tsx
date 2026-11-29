import Select from '@plitzi/plitzi-ui/Select';
import Select2 from '@plitzi/plitzi-ui/Select2';
import { useCallback, useMemo } from 'react';

import { useCommonStore } from '@plitzi/sdk-shared/store';
import { folderTenantOf, pageTenantOf } from '@plitzi/sdk-shared/tenants';

import LayoutPicker from '../LayoutPicker';
import { tenantSummary } from '../Page/settingsSummary';

import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

type SettingsProps = {
  id?: string;
  layout?: string;
  layoutContainer?: string;
  subType?: 'div' | 'header' | 'footer' | 'nav' | 'main' | 'section' | 'article' | 'aside' | 'address' | 'figure';
  folder?: string;
  /** Which site of a space that serves businesses it is the shell of — as a page's, its folder's word first. */
  tenant?: PageTenant | '';
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({
  id,
  layout = '',
  layoutContainer = '',
  subType = 'div',
  folder = '',
  tenant = '',
  onUpdate
}: SettingsProps) => {
  const [[pageFolders, tenants]] = useCommonStore(['schema.pageFolders', 'schema.settings.tenants']);
  const folderTenant = folderTenantOf(folder, pageFolders);

  const handleChangeTenant = useCallback((value: string) => onUpdate?.('tenant', value), [onUpdate]);

  const handleChangeSubType = useCallback((value: string) => onUpdate?.('subType', value), [onUpdate]);

  const handleChangeFolder = useCallback(
    (option?: Exclude<Option, OptionGroup>) => onUpdate?.('folder', option?.value ?? ''),
    [onUpdate]
  );

  const pageFolderOptions = useMemo(
    () => [
      { value: '', label: 'None' },
      ...pageFolders.map(({ id, name: folderName }) => ({ value: id, label: folderName }))
    ],
    [pageFolders]
  );

  return (
    <div className="flex flex-col gap-4 py-2">
      <Select value={subType} label="Container Tag" onChange={handleChangeSubType}>
        <option value="div">Div</option>
        <option value="header">Header</option>
        <option value="footer">Footer</option>
        <option value="nav">Nav</option>
        <option value="main">Main</option>
        <option value="section">Section</option>
        <option value="article">Article</option>
        <option value="aside">Aside</option>
        <option value="address">Address</option>
        <option value="figure">Figure</option>
      </Select>
      <Select2
        label="Folder"
        value={folder}
        options={pageFolderOptions}
        placeholder="None"
        onChange={handleChangeFolder}
      />
      {/* Only where the space serves businesses: a page of one site renders in a layout of its site, or of both. */}
      {(tenants !== undefined || tenant !== '') &&
        (folderTenant === undefined ? (
          <Select value={tenant} label="Site" onChange={handleChangeTenant} placeholder="Both sites" size="xs">
            <option value="required">A business&apos;s site</option>
            <option value="none">The space&apos;s own site</option>
          </Select>
        ) : (
          <span className="text-xs">Site: {tenantSummary(folderTenant)} — said by its folder.</span>
        ))}
      {(tenants !== undefined || tenant !== '') && (
        <span className="text-ui-fg-subtle text-xs">
          {pageTenantOf({ tenant }) === undefined && folderTenant === undefined
            ? 'The shell of both sites: what a page both share renders in.'
            : "The shell of one site: only that site's pages render in it."}
        </span>
      )}
      <LayoutPicker
        layout={layout}
        layoutContainer={layoutContainer}
        ownLayoutId={id}
        onUpdate={onUpdate}
        {...(tenants === undefined ? {} : { site: { tenant: folderTenant ?? pageTenantOf({ tenant }) } })}
      />
      <span className="text-ui-fg-subtle text-xs">
        A layout can sit inside another one: pages using this layout are shown inside it, and it inside the one picked
        here — the outer shell stays mounted while moving between pages that share it.
      </span>
    </div>
  );
};

export default Settings;
