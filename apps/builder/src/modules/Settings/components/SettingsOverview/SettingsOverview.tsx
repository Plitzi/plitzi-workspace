import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback } from 'react';

import { pageAccessOf } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import BlockCard from '@pmodules/App/components/BlockCard';
import Checklist from '@pmodules/App/components/Checklist';
import Notice from '@pmodules/App/components/Notice';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import ViewPage from '@pmodules/App/components/ViewPage';
import useSpaceTargets from '@pmodules/App/hooks/useSpaceTargets';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { domainsState, plural, securityState, state } from './helpers';
import { modeOf, SIGN_IN_MODES } from '../SignInSettings/helpers';

import type { ChecklistStep } from '@pmodules/App/components/Checklist';

/**
 * Where Settings opens: each part of the space's settings as it stands — the identity it shows, what crawlers may read,
 * what its pages are held to, how people sign in and who holds a role, its tenants, channels and the rarely changed — with the way into each, the
 * few things to set before publishing while any is missing, and what is on that should not stay on.
 */
const SettingsOverview = () => {
  const { open } = use(ViewNavContext);
  const [[settings, flat, pageIds]] = useBuilderStore(['schema.settings', 'schema.flat', 'schema.pages']);
  const { webId } = useBuilderNetwork();
  const { data: tenancy } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);
  const { data: visitors = [] } = useGraphQL('SpaceVisitors', result => result?.SpaceVisitors);
  const { data: security } = useGraphQL('SpaceSecurity', result => result?.SpaceSecurity);
  const { targets } = useSpaceTargets();
  const ownDomains = (targets?.targets ?? []).filter(target => !target.plitziOwned);
  const [hidden, setHidden] = useStorage<boolean>(`builder-state.settingsBeforePublish.${String(webId)}`, false);

  const identity = [settings.siteName, settings.favicon, settings.shareImage, settings.language].filter(
    value => typeof value === 'string' && value !== ''
  ).length;
  const blocked = Array.isArray(settings.blockAiCrawlers) ? settings.blockAiCrawlers.length : 0;
  const mode = SIGN_IN_MODES.find(
    each => each.value === modeOf(settings.userProvider, tenancy?.accounts.enabled ?? false)
  );
  const guarded = pageIds.filter(id => Object.hasOwn(flat, id) && pageAccessOf(flat[id].attributes) !== undefined);
  const roles = Object.keys(settings.visitorRoles ?? {}).length;
  const channels = Object.keys(settings.channels ?? {}).length;

  const handleOpen = useCallback((id: string) => open(id), [open]);
  const handleOpenSite = useCallback(() => open('site'), [open]);
  const handleOpenSecurity = useCallback(() => open('security'), [open]);
  const handleHide = useCallback(() => setHidden(true), [setHidden]);

  const openSite = (
    <Button size="xs" onClick={handleOpenSite}>
      Open Site
    </Button>
  );
  const steps: ChecklistStep[] = [
    {
      id: 'name',
      label: 'Name your site',
      how: 'What a browser tab and a shared link call it.',
      done: Boolean(settings.siteName),
      doneWith: settings.siteName,
      action: openSite
    },
    {
      id: 'language',
      label: 'Say its language',
      how: 'What browsers, screen readers and translators read your pages as.',
      done: Boolean(settings.language),
      doneWith: settings.language,
      action: openSite
    },
    {
      id: 'icon',
      label: 'Give it an icon',
      how: 'The small picture in the tab. Plitzi’s shows until you choose one.',
      done: Boolean(settings.favicon),
      action: openSite
    },
    {
      id: 'share',
      label: 'Choose the picture a shared link shows',
      how: 'For every page without one of its own.',
      done: Boolean(settings.shareImage),
      action: openSite
    }
  ];

  return (
    <ViewPage
      title="Settings"
      description="How your site introduces itself, who signs in and what it serves — each part as it stands now."
    >
      {settings.debugMode === true && (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <b className="font-semibold">Dev tools are on for visitors.</b> Anyone who opens your site can read its
              elements, state and interactions. Switch them off when you are done.
            </span>
            <Button size="xs" intent="secondary" onClick={handleOpenSecurity}>
              Open Security
            </Button>
          </span>
        </Notice>
      )}
      {!hidden && steps.some(step => !step.done) && (
        <Checklist
          id="before-publish"
          title="Before you publish"
          description="What a visitor sees of your site before any page: its name, language, icon and picture."
          steps={steps}
          onHide={handleHide}
        />
      )}
      <div className="@container">
        <div className="grid gap-4 @2xl:grid-cols-2">
          <BlockCard
            id="site"
            title="Site"
            icon="fa-solid fa-globe"
            iconClassName="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-300"
            count={`${String(identity)}/4`}
            description="Its name, language, icon, theme colour and the picture a shared link shows."
            state={
              identity === 4
                ? state('All set', 'success')
                : state(`${plural(4 - identity, 'thing', 'things')} left to set`, 'caution')
            }
            onOpen={handleOpen}
          />
          <BlockCard
            id="search"
            title="Search & AI"
            icon="fa-solid fa-magnifying-glass"
            iconClassName="bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
            count={blocked}
            description="Which AI crawlers may read it, and robots.txt and llms.txt."
            state={
              blocked === 0
                ? state('Every crawler may read it', 'neutral')
                : state(`${plural(blocked, 'kind', 'kinds')} of AI crawler kept out`, 'success')
            }
            onOpen={handleOpen}
          />
          <BlockCard
            id="domains"
            title="Domains"
            icon="fa-solid fa-link"
            iconClassName="bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300"
            count={ownDomains.length}
            description="Your Plitzi address and your own domains: their DNS, where each is served, automation and security."
            state={domainsState(ownDomains)}
            onOpen={handleOpen}
          />
          <BlockCard
            id="security"
            title="Security"
            icon="fa-solid fa-shield-halved"
            iconClassName="bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
            count={null}
            description="Each address’s Content-Security-Policy, https and framing, security.txt and the dev tools for visitors."
            state={securityState(settings.debugMode === true, security, targets?.targets)}
            onOpen={handleOpen}
          />
          <BlockCard
            id="sign-in"
            title="Sign-in"
            icon="fa-solid fa-lock"
            iconClassName="bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
            count={guarded.length}
            description="How people sign in, and the pages that need a signed-in visitor."
            state={state(
              `${mode?.label ?? 'No sign-in'} · ${plural(guarded.length, 'page needs', 'pages need')} it`,
              mode?.value === 'none' && guarded.length > 0 ? 'caution' : 'success'
            )}
            onOpen={handleOpen}
          />
          <BlockCard
            id="people"
            title="People & roles"
            icon="fa-solid fa-user-group"
            iconClassName="bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
            count={roles}
            description="The roles a signed-in person may hold here, and who you gave them to."
            state={
              roles === 0
                ? state('No roles yet', 'neutral')
                : visitors.length === 0
                  ? state('No one holds one yet', 'neutral')
                  : state(`${plural(visitors.length, 'person holds', 'people hold')} one`, 'success')
            }
            onOpen={handleOpen}
          />
          <BlockCard
            id="tenants"
            title="Tenants"
            icon="fa-solid fa-store"
            iconClassName="bg-ui-hover text-ui-fg-muted"
            count={tenancy?.enabled ? 'On' : 'Off'}
            description="Many businesses served from this space, each with its brand, people and address."
            state={
              tenancy?.enabled ? state('Serving tenants', 'success') : state('This space serves no tenants', 'neutral')
            }
            onOpen={handleOpen}
          />
          <BlockCard
            id="realtime"
            title="Realtime"
            icon="fa-solid fa-tower-broadcast"
            iconClassName="bg-ui-hover text-ui-fg-muted"
            count={channels}
            description="Channels that carry what happens to every page listening, as it happens."
            state={
              channels === 0 ? state('None yet', 'neutral') : state(plural(channels, 'channel', 'channels'), 'success')
            }
            onOpen={handleOpen}
          />
          <BlockCard
            id="advanced"
            title="Advanced"
            icon="fa-solid fa-sliders"
            iconClassName="bg-ui-hover text-ui-fg-muted"
            count={null}
            description="Breakpoints, pages sent with the first one, the state kept between visits, notifications."
            state={state('As Plitzi sets them, unless you changed one', 'neutral')}
            onOpen={handleOpen}
          />
        </div>
      </div>
    </ViewPage>
  );
};

export default SettingsOverview;
