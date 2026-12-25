import Alert from '@plitzi/plitzi-ui/Alert';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import Select2 from '@plitzi/plitzi-ui/Select2';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';

import { getPageFullPath } from '@plitzi/sdk-navigation';
import { get, pick } from '@plitzi/sdk-shared/helpers';
import {
  attributesAsType,
  isPageType,
  maintenancePageOf,
  notFoundPageIn,
  pageTypeOf,
  unavailablePageOf,
  unavailableWhenOf
} from '@plitzi/sdk-shared/navigation';
import { essentialServerElementsOf, OG_TYPES, pageAccessOf, untitledPageTitle } from '@plitzi/sdk-shared/schema';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { folderTenantOf, pageTenantOf, TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';

import SettingsSection from '../../../components/SettingsSection';
import useSettingsUpdate from '../../useSettingsUpdate';
import LayoutPicker from '../LayoutPicker';
import UnavailableWhen from './components/UnavailableWhen';
import {
  OG_TYPE_LABELS,
  accessHelp,
  accessSummary,
  isRestricted,
  PAGE_TYPE_LABELS,
  pageTypeHelp,
  scrollOf,
  seoSummary,
  tenantHelp,
  tenantSummary
} from './settingsSummary';
import SharePreview from './SharePreview';

import type { DocumentScroll } from './declaration';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { UnavailableScenario } from '@plitzi/sdk-shared/navigation';
import type { PageAccess } from '@plitzi/sdk-shared/schema';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { ChangeEvent, KeyboardEvent } from 'react';

type SettingsProps = {
  id?: string;
  /** What the page is (`pageType`): a page, the 404 page, the maintenance page or the unavailable page. */
  pageType?: string;
  /** When the unavailable page is drawn (`unavailableWhen`): every scenario when left out. */
  unavailableWhen?: unknown;
  /** It is the home page. */
  default?: boolean;
  seoEnabled?: boolean;
  enabled?: boolean;
  name?: string;
  folder?: string;
  seoPageTitle?: string;
  seoPageDescription?: string;
  seoRobots?: string;
  seoImage?: string;
  seoImageAlt?: string;
  seoType?: string;
  slug?: string;
  layout?: string;
  layoutContainer?: string;
  accessLevel?: 'public' | 'authenticated' | '';
  unauthorizedBehaviour?: '' | 'redirect' | 'notFound';
  unauthorizedPageRedirect?: string;
  documentScroll?: DocumentScroll | '';
  access?: PageAccess | '';
  tenant?: PageTenant | '';
  onUpdate?: (key: string, value: string | boolean | number | PageAccess | UnavailableScenario[]) => void;
};

const Settings = ({
  id = '',
  pageType = '',
  unavailableWhen,
  default: isHome = false,
  seoEnabled = false,
  enabled = true,
  name = '',
  folder = '',
  seoPageTitle = '',
  seoPageDescription = '',
  seoRobots = '',
  seoImage = '',
  seoImageAlt = '',
  seoType = '',
  slug = '',
  layout = '',
  layoutContainer = '',
  accessLevel = '',
  unauthorizedBehaviour = '',
  unauthorizedPageRedirect = '',
  documentScroll = '',
  access = '',
  tenant = '',
  onUpdate
}: SettingsProps) => {
  const permissions = pageAccessOf({ access })?.permissions.join(', ') ?? '';
  // What is being typed: kept here until the field is left, so a comma typed before the next name is not tidied away.
  const [permissionsDraft, setPermissionsDraft] = useState(permissions);
  useEffect(() => setPermissionsDraft(permissions), [permissions]);
  // The address moves once, when the field is left: at each letter it would leave a redirect from every half-typed one.
  const [slugDraft, setSlugDraft] = useState(slug);
  useEffect(() => setSlugDraft(slug), [slug]);
  const [[flat, pages, pageFolders, tenants, visitorRoles, userProvider]] = useCommonStore([
    'schema.flat',
    'schema.pages',
    'schema.pageFolders',
    'schema.settings.tenants',
    'schema.settings.visitorRoles',
    'schema.settings.userProvider'
  ]);

  const folderTenant = folderTenantOf(folder, pageFolders);
  const servedTo = folderTenant ?? pageTenantOf({ tenant });
  const folderName = pageFolders.find(each => each.id === folder)?.name ?? folder;

  const pagesParsed = useMemo(
    () =>
      Object.values(
        pick(
          flat,
          pages.filter(page => page !== id)
        )
      ),
    [flat, id, pages]
  );

  const [siteName] = useCommonStore('schema.settings.siteName');
  // What the page is called while it writes no title of its own, which is what its site does.
  const shownTitle = seoPageTitle || untitledPageTitle({ name, default: isHome }, siteName);
  const update = useSettingsUpdate(onUpdate);

  /**
   * Why the last change of what the page is — its type, or the folder of a 404 page — was not made: one 404 page per
   * place (the space, or one folder) and one maintenance page per space, or the router and the server would pick one of
   * two. Said beside the field it was asked in.
   */
  const [typeRefusal, setTypeRefusal] = useState('');
  const type = pageTypeOf({ pageType });
  /** A page's name as the panel says it, or its id when it has none; nothing for no page. */
  const nameOfPage = useCallback(
    (other: string | undefined): string | undefined => {
      const name: unknown = other !== undefined && Object.hasOwn(flat, other) ? flat[other].attributes.name : undefined;

      return other === undefined ? undefined : typeof name === 'string' && name !== '' ? name : other;
    },
    [flat]
  );

  const notFoundAlready = useCallback(
    (inFolder: string): string | undefined => nameOfPage(notFoundPageIn({ flat, pages }, inFolder, id)),
    [nameOfPage, flat, pages, id]
  );

  const handleChangeSlug = useCallback((value: string) => {
    if (!value || /^[a-zA-Z0-9:*/_-]+$/.test(value)) {
      setSlugDraft(value);
    }
  }, []);

  const handleSaveSlug = useCallback(() => {
    const next = slugDraft.replaceAll(/\/{2,}/g, '/');
    setSlugDraft(next);
    if (next !== slug) {
      onUpdate?.('slug', next);
    }
  }, [onUpdate, slug, slugDraft]);

  const handleSlugKey = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        handleSaveSlug();
      } else if (e.key === 'Escape') {
        setSlugDraft(slug);
      }
    },
    [handleSaveSlug, slug]
  );

  /** What the page is, changed: one 404 page per place and one maintenance page per space, refused with the way. */
  const handleChangeType = useCallback(
    (value: string) => {
      if (!isPageType(value) || value === type) {
        return;
      }

      const other =
        value === 'notFound'
          ? notFoundAlready(folder)
          : value === 'maintenance'
            ? nameOfPage(maintenancePageOf({ flat, pages }, id))
            : value === 'unavailable'
              ? nameOfPage(unavailablePageOf({ flat, pages }, id))
              : undefined;
      if (other !== undefined) {
        setTypeRefusal(
          value === 'notFound'
            ? `"${other}" is already the 404 page ${folder ? 'of this folder' : 'of the space'}: one per place. Use "Use as 404 page" in the Pages panel to make this one it instead.`
            : value === 'maintenance'
              ? `"${other}" is already the maintenance page: one per space. Use "Use as maintenance page" in the Pages panel to make this one it instead.`
              : `"${other}" is already the unavailable page: one per space. Make it a page first.`
        );

        return;
      }

      setTypeRefusal('');
      const next = attributesAsType({ flat, pages }, id, value);
      onUpdate?.('pageType', value === 'page' ? '' : value);
      if (value === 'page' && typeof next.slug === 'string' && next.slug !== slug) {
        onUpdate?.('slug', next.slug);
      }
    },
    [type, notFoundAlready, folder, nameOfPage, flat, pages, id, onUpdate, slug]
  );

  // Read only where the panel shows them: the unavailable page's.
  const essentials = useMemo(
    () =>
      pageType === 'unavailable'
        ? essentialServerElementsOf(flat).map(({ id, rootId }) => ({ id, on: nameOfPage(rootId) ?? rootId }))
        : [],
    [flat, nameOfPage, pageType]
  );

  const handleChangeUnavailableWhen = useCallback(
    (value: UnavailableScenario[]) => onUpdate?.('unavailableWhen', value),
    [onUpdate]
  );

  // Only somebody signed in holds a permission: a page that asks for one is theirs, whatever its `accessLevel` leaves out.
  const opensTo = permissions !== '' && accessLevel === '' ? 'authenticated' : accessLevel;

  const handleChangeAccessLevel = useCallback(
    (value: string) => {
      onUpdate?.('accessLevel', value);
      if (value !== 'authenticated' && permissions !== '') {
        onUpdate?.('access', '');
      }

      onUpdate?.('unauthorizedBehaviour', '');
      onUpdate?.('unauthorizedPageRedirect', '');
    },
    [onUpdate, permissions]
  );

  // Written as a list a person types — `adminManage, billing` — and kept as the names, or no `access` once it is empty.
  const handleBlurPermissions = useCallback(() => {
    const names = permissionsDraft
      .split(',')
      .map(name => name.trim())
      .filter(Boolean);
    onUpdate?.('access', names.length > 0 ? { permissions: names } : '');
  }, [onUpdate, permissionsDraft]);

  const handleChangeSeoEnabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('seoEnabled', e.target.checked),
    [onUpdate]
  );

  const handleChangeEnabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('enabled', e.target.checked),
    [onUpdate]
  );

  const handleChangeFolder = useCallback(
    (option?: Exclude<Option, OptionGroup>) => {
      const into = option?.value ?? '';
      const other = type === 'notFound' ? notFoundAlready(into) : undefined;
      if (other !== undefined) {
        setTypeRefusal(
          `"${other}" is already the 404 page ${into ? 'of that folder' : 'of the space'}: one per place. Make one of them a page first.`
        );

        return;
      }

      setTypeRefusal('');
      onUpdate?.('folder', into);
    },
    [onUpdate, notFoundAlready, type]
  );

  const pageFolderOptions = useMemo(
    () => [
      { value: '', label: 'None' },
      ...pageFolders.map(({ id, name: folderName }) => ({ value: id, label: folderName }))
    ],
    [pageFolders]
  );

  const fullpath = useMemo(() => getPageFullPath(flat, pageFolders, id, true), [flat, pageFolders, id]);

  const accessState = useMemo(() => {
    const redirectName: unknown = Object.hasOwn(flat, unauthorizedPageRedirect)
      ? flat[unauthorizedPageRedirect].attributes.name
      : undefined;

    return {
      accessLevel,
      permissions: pageAccessOf({ access })?.permissions ?? [],
      unauthorizedBehaviour,
      redirectName: typeof redirectName === 'string' ? redirectName : ''
    };
  }, [accessLevel, access, unauthorizedBehaviour, flat, unauthorizedPageRedirect]);
  // Only a space that gives its visitors roles knows every permission there is: with an API of its own, that says them.
  const given = useMemo(
    () => new Set([visitorRoles, tenants?.roles].flatMap(roles => Object.values(roles ?? {}).flat())),
    [tenants?.roles, visitorRoles]
  );
  const ungiven =
    visitorRoles === undefined && userProvider !== 'server'
      ? []
      : accessState.permissions.filter(
          permission => !given.has(permission) && !Object.hasOwn(TENANT_PERMISSIONS, permission)
        );
  const permissionsListId = useId();
  const scroll = scrollOf(documentScroll);

  return (
    <div className="flex flex-col py-2">
      <SettingsSection
        id="page-page"
        title="Page"
        summary={[type === 'page' ? fullpath : PAGE_TYPE_LABELS[type], enabled ? '' : 'disabled']
          .filter(Boolean)
          .join(' · ')}
        defaultOpen
      >
        <Checkbox label="Page enabled" checked={enabled} onChange={handleChangeEnabled} size="xs" />
        {!enabled && (
          <Alert intent="info" size="xs" solid={false}>
            <span className="text-xs">While disabled, this page is not served to anybody</span>
          </Alert>
        )}
        {/* Its address stays as it is: links to it, on other sites too, go on working. */}
        <Input value={name} label="Page name" onChange={update.text('name')} size="xs" />
        {/* What the page is, said rather than read off its slug. The home is a page; another is made it in Pages. */}
        <div className="flex flex-col gap-1">
          {isHome && (
            <span className="text-xs">
              <span className="font-semibold">The home page</span> — at /. Make another page the home in the Pages panel
              to make this one something else.
            </span>
          )}
          {!isHome && (
            <Select value={type} label="This page is" onChange={handleChangeType} size="xs">
              {Object.entries(PAGE_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
          {!isHome && <span className="text-ui-fg-subtle text-xs">{pageTypeHelp(type, folder !== '')}</span>}
          {typeRefusal && (
            <Alert intent="warning" size="xs" solid={false}>
              <span className="text-xs">{typeRefusal}</span>
            </Alert>
          )}
        </div>
        {type === 'unavailable' && (
          <UnavailableWhen
            value={unavailableWhenOf({ unavailableWhen })}
            essentials={essentials}
            onChange={handleChangeUnavailableWhen}
          />
        )}
        {type === 'page' && (
          <div className="flex flex-col gap-1">
            <Input
              value={slugDraft}
              onChange={handleChangeSlug}
              onBlur={handleSaveSlug}
              onKeyDown={handleSlugKey}
              label="Address"
              size="xs"
            />
            <span className="text-ui-fg-subtle truncate text-xs" title={fullpath}>
              Full address: <span className="text-ui-fg font-semibold">{fullpath}</span>
            </span>
            <span className="text-ui-fg-subtle text-xs">
              {slugDraft === slug
                ? 'Letters, numbers and _ - : / *'
                : 'Press Enter to save the address, Escape to keep the old one'}
            </span>
          </div>
        )}
        <Select2
          label="Folder"
          value={folder}
          options={pageFolderOptions}
          placeholder="None"
          onChange={handleChangeFolder}
          size="xs"
        />
        <LayoutPicker
          layout={layout}
          layoutContainer={layoutContainer}
          onUpdate={onUpdate}
          {...(tenants === undefined ? {} : { site: { tenant: servedTo } })}
        />
      </SettingsSection>
      <SettingsSection
        id="page-access"
        title="Access"
        summary={accessSummary(accessState)}
        highlight={isRestricted(accessState)}
      >
        <Select value={opensTo} label="Who can open it" onChange={handleChangeAccessLevel} size="xs">
          <option value="">Anyone</option>
          <option value="authenticated">Only people who are signed in</option>
          <option value="public">Only people who are not signed in</option>
        </Select>
        {opensTo === 'authenticated' && (
          <>
            <Input
              label="Required permissions"
              value={permissionsDraft}
              onChange={setPermissionsDraft}
              onBlur={handleBlurPermissions}
              placeholder="None"
              list={permissionsListId}
              size="xs"
            />
            <datalist id={permissionsListId}>
              {[...given].map(permission => (
                <option key={permission} value={permission} />
              ))}
            </datalist>
            {ungiven.length > 0 && (
              <Alert intent="warning" size="xs" solid={false}>
                <span className="text-xs">
                  No role gives {ungiven.join(', ')}, so nobody can open this page. Add{' '}
                  {ungiven.length === 1 ? 'it' : 'them'} to a role in Settings, under People & roles.
                </span>
              </Alert>
            )}
          </>
        )}
        {opensTo !== '' && (
          <Select
            label="What everyone else sees"
            value={unauthorizedBehaviour}
            onChange={update.text('unauthorizedBehaviour')}
            size="xs"
          >
            <option value="">That they have no access</option>
            <option value="redirect">Another page</option>
            <option value="notFound">The 404 page</option>
          </Select>
        )}
        {unauthorizedBehaviour === 'redirect' && (
          <Select
            value={unauthorizedPageRedirect}
            label="Which page"
            onChange={update.text('unauthorizedPageRedirect')}
            placeholder="None"
            size="xs"
          >
            {pagesParsed.map(page => (
              <option key={page.id} value={page.id}>
                {get(page, 'attributes.name') as string}
              </option>
            ))}
          </Select>
        )}
        <span className="text-ui-fg-subtle text-xs">{accessHelp(accessState)}</span>
      </SettingsSection>
      {/* Only where the space serves tenants: anywhere else every page is the space's own. */}
      {(tenants !== undefined || tenant !== '') && (
        <SettingsSection
          id="page-tenant"
          title="Site"
          summary={tenantSummary(servedTo)}
          highlight={servedTo !== undefined}
        >
          {folderTenant === undefined ? (
            <Select value={tenant} label="Site" onChange={update.text('tenant')} placeholder="Shared by both" size="xs">
              <option value="none">Your space</option>
              <option value="required">Tenants</option>
            </Select>
          ) : (
            // A folder that says whom it serves says it of every page in it: moved out, the page's own word is back.
            <span className="text-xs">
              {tenantSummary(folderTenant)} — said by its folder, {folderName}.
            </span>
          )}
          <span className="text-ui-fg-subtle text-xs">{tenantHelp(servedTo)}</span>
        </SettingsSection>
      )}
      <SettingsSection id="page-scroll" title="Scroll" summary={scroll.label}>
        <Select
          value={documentScroll}
          label="Document scroll"
          onChange={update.text('documentScroll')}
          placeholder="Scrolls"
          size="xs"
        >
          <option value="noBounce">No bounce</option>
          <option value="locked">Locked</option>
        </Select>
        <span className="text-ui-fg-subtle text-xs">{scroll.help}</span>
      </SettingsSection>
      <SettingsSection
        id="page-seo"
        title="Search & sharing"
        summary={seoSummary(seoEnabled, shownTitle)}
        highlight={seoEnabled}
      >
        <Checkbox label="SEO enabled" checked={seoEnabled} onChange={handleChangeSeoEnabled} size="xs" />
        {seoEnabled && (
          <>
            <Input
              value={seoPageTitle}
              label="SEO title"
              placeholder={shownTitle}
              onChange={update.text('seoPageTitle')}
              size="xs"
            />
            <TextArea
              label="SEO description"
              placeholder="What somebody finds on this page"
              value={seoPageDescription}
              onChange={update.text('seoPageDescription')}
              rows={3}
              size="xs"
            />
            <Input
              value={seoRobots}
              label="Robots"
              placeholder="index, follow"
              onChange={update.text('seoRobots')}
              size="xs"
            />
            <Select
              value={seoType}
              label="Shared as"
              onChange={update.text('seoType')}
              size="xs"
              placeholder="A website — the default"
            >
              {/* The default is the placeholder: listed too, "website" was offered twice. */}
              {OG_TYPES.filter(type => type !== 'website').map(type => (
                <option key={type} value={type}>
                  {OG_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
            <span className="text-ui-fg-subtle text-xs">
              What a social network or a chat shows a link to this page as (Open Graph). Leave it a website unless the
              page is one article, a profile or a piece of music or video.
            </span>
            <Input
              value={seoImage}
              label="Share image"
              placeholder="/og.png, https://…, or {{ apiContainer_room.cover }}"
              onChange={update.text('seoImage')}
              size="xs"
            />
            <Input
              value={seoImageAlt}
              label="Share image description"
              placeholder="What the picture shows"
              onChange={update.text('seoImageAlt')}
              size="xs"
            />
            <SettingsSection id="page-seo-previews" title="Previews" summary="Search result and share card">
              <span className="text-ui-fg-subtle text-xs">
                How this page&#39;s title and description show in search results (SERPs):
              </span>
              {/* A search result as a search engine draws it: white, its own colours, in either scheme of the builder. */}
              <div className="rounded border border-gray-300 bg-white px-2 py-1">
                <div className="mb-1 pt-1 text-xl text-[#1a0dab]">
                  <label>{shownTitle}</label>
                </div>
                <div className="text-sm text-[#006621]">
                  <span>www.url.com</span>
                </div>
                <div className="settings-seo__description mb-1 pt-1 text-sm text-[#4d5156]">
                  {seoPageDescription.length > 160 ? `${seoPageDescription.slice(0, 160)}...` : seoPageDescription}
                </div>
              </div>
              <SharePreview
                title={shownTitle}
                description={seoPageDescription}
                {...(seoImage ? { image: seoImage } : {})}
                {...(seoImageAlt ? { imageAlt: seoImageAlt } : {})}
              />
            </SettingsSection>
          </>
        )}
      </SettingsSection>
    </div>
  );
};

export default Settings;
