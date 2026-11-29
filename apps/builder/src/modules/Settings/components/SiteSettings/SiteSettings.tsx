import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, use, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { DEFAULT_FAVICON, spaceIdentity, spaceIdentityProblems } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import ColourField from './components/ColourField';
import MadeSharePicture from './components/MadeSharePicture';
import SharePreview from './components/SharePreview';
import useMadeSharePicture from './useMadeSharePicture';
import { drawable, themeColourOf } from '../../helpers';

import type { SpaceIdentity } from '@plitzi/sdk-shared/schema';

/** The identity settings edited as one line of text each. */
type TextSetting = 'siteName' | 'language' | 'favicon' | 'shareImage';

/**
 * Who the site is where it shows — its name and language, its tab's icon, the colour a phone paints around it, and the
 * picture a link to it shows when its page names none — drawn as a tab and a shared link while it is typed. Held to
 * what a head reads (`spaceIdentityProblems`), the same check authoring refuses on; a page's own title, description and
 * picture are the page's (its settings → SEO). Each change is saved to the draft as it is made.
 */
const SiteSettings = () => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { eventBridge } = use(EventBridgeContext);
  const [identity, setIdentity] = useState<SpaceIdentity>(() => spaceIdentity(settings));
  const { light, dark } = themeColourOf(identity.themeColor);
  const problems = spaceIdentityProblems(identity);
  const made = useMadeSharePicture();
  const { make } = made;
  const handleMake = useCallback(() => void make(), [make]);

  const save = useCallback(
    (name: string, value: unknown) => void eventBridge.emit('main', 'schemaUpdateSettings', value, name),
    [eventBridge]
  );

  // An emptied field is a setting left out — the default — never an empty value the head would write.
  const handleText = useCallback(
    (name: TextSetting) => (value: string) => {
      const next = value === '' ? undefined : value;
      setIdentity(state => {
        const { [name]: _dropped, ...rest } = state;

        return next === undefined ? rest : { ...rest, [name]: next };
      });
      save(name, next);
    },
    [save]
  );

  const handleColour = useCallback(
    (scheme: 'light' | 'dark') => (value: string) => {
      const colours = { light, dark, [scheme]: value };
      const next =
        colours.light === '' && colours.dark === ''
          ? undefined
          : colours.dark === ''
            ? colours.light
            : { ...(colours.light ? { light: colours.light } : {}), dark: colours.dark };
      setIdentity(state => {
        const { themeColor: _dropped, ...rest } = state;

        return next === undefined ? rest : { ...rest, themeColor: next };
      });
      save('themeColor', next);
    },
    [light, dark, save]
  );

  return (
    <ViewPage
      narrow
      title="Site"
      description="How your site introduces itself — in a browser tab, a phone’s browser and a link someone shares."
    >
      <ViewSection id="identity" title="Identity" rows>
        <SettingRow label="Site name" description="What a tab and a shared link call it." htmlFor="siteName">
          <Input
            size="sm"
            id="siteName"
            name="siteName"
            placeholder="My site"
            value={identity.siteName ?? ''}
            onChange={handleText('siteName')}
          />
        </SettingRow>
        <SettingRow
          label="Language"
          description="What browsers, screen readers and translators read your pages as — en, es, es-MX."
          htmlFor="language"
        >
          <Input
            size="sm"
            id="language"
            name="language"
            placeholder="en"
            value={identity.language ?? ''}
            onChange={handleText('language')}
          />
        </SettingRow>
        <SettingRow
          label="Icon"
          description="The small picture in the tab: an address, or a favicon in your project’s public/assets/. Plitzi’s until you name one."
          htmlFor="favicon"
        >
          <Input
            size="sm"
            id="favicon"
            name="favicon"
            placeholder="https://…/favicon.svg"
            value={identity.favicon ?? ''}
            onChange={handleText('favicon')}
          />
        </SettingRow>
        <SettingRow
          label="Theme colour"
          description="What a phone paints around your site, in each scheme. One alone serves both."
        >
          <div className="flex gap-3">
            <ColourField name="themeColorLight" label="Light" value={light} onChange={handleColour('light')} />
            <ColourField name="themeColorDark" label="Dark" value={dark} onChange={handleColour('dark')} />
          </div>
        </SettingRow>
        {problems.length > 0 && (
          <div className="px-5 py-4">
            <Notice tone="caution">
              <ul className="flex flex-col gap-1">
                {problems.map(problem => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </Notice>
          </div>
        )}
      </ViewSection>
      <ViewSection
        id="sharing"
        title="How it shows"
        description="In a browser tab, and as a link someone shares. A page with a picture of its own shows that one — under Search & sharing in its settings; the rest show this."
      >
        <div className="@container">
          <div className="grid gap-6 @xl:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="shareImage" className="text-ui-fg text-sm font-medium">
                Share image
              </label>
              <span className="text-ui-fg-subtle text-xs leading-relaxed">
                An address, or a file of your project’s public/ — about 1200 × 630.
              </span>
              <Input
                size="sm"
                id="shareImage"
                name="shareImage"
                placeholder="/og.png or https://…"
                value={identity.shareImage ?? ''}
                onChange={handleText('shareImage')}
              />
              {identity.shareImage === undefined && made.available && (
                <MadeSharePicture made={made} onMake={handleMake} />
              )}
            </div>
            <SharePreview
              siteName={identity.siteName}
              image={identity.shareImage === undefined ? made.image : drawable(identity.shareImage)}
              icon={identity.favicon === undefined ? DEFAULT_FAVICON : drawable(identity.favicon)}
            />
          </div>
        </div>
      </ViewSection>
      <p className="text-ui-fg-subtle text-xs">Saved to the draft as you change it; your next publish takes it live.</p>
    </ViewPage>
  );
};

export default SiteSettings;
