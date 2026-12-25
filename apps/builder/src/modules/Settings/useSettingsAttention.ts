import { redirectProblems } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { stateKeyProblems } from './components/AdvancedSettings/components/StateSettings/helpers';

export type SettingsAttention = Partial<Record<string, { count: number; tone: 'caution' | 'danger'; label: string }>>;

const said = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

const keyTextOf = (keys: unknown): string => (Array.isArray(keys) ? keys.join(', ') : '');

/**
 * What each page of Settings holds that asks for a look, by its id — so its entry in the menu says it, and a warning is
 * never found only by opening the page it is on: a site with no name or language, its own accounts sending no email, a
 * tenants contract that does not read, redirects that do not do what they say, dev tools left on for visitors or state lists that contradict each other.
 */
const useSettingsAttention = (): SettingsAttention => {
  const [[settings, flat, pages, pageFolders]] = useBuilderStore([
    'schema.settings',
    'schema.flat',
    'schema.pages',
    'schema.pageFolders'
  ]);
  const { data: tenancy } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);

  const identity = [settings.siteName, settings.language].filter(value => !said(value)).length;
  const mailless = tenancy?.accounts.enabled === true && !tenancy.accounts.mailCredential;
  const contract = settings.tenants === undefined ? undefined : checkTenantsContract(settings.tenants);
  const redirects = redirectProblems({ flat, pages, pageFolders, settings }).length;
  const stateProblems =
    settings.keepState === true
      ? stateKeyProblems({
          transientState: keyTextOf(settings.transientState),
          keptState: keyTextOf(settings.keptState),
          paintedState: keyTextOf(settings.paintedState),
          browserState: keyTextOf(settings.browserState)
        }).length
      : 0;

  return {
    site: { count: identity, tone: 'caution', label: `${String(identity)} of its name and language not set` },
    redirects: {
      count: redirects,
      tone: 'caution',
      label: `${String(redirects)} ${redirects === 1 ? 'redirect needs' : 'redirects need'} a look`
    },
    'sign-in': {
      count: mailless ? 1 : 0,
      tone: 'caution',
      label: 'Its accounts have no email server, so nobody can confirm their address'
    },
    tenants: { count: contract && !contract.ok ? 1 : 0, tone: 'danger', label: 'The tenants settings cannot be read' },
    security: {
      count: settings.debugMode === true ? 1 : 0,
      tone: 'caution',
      label: 'Dev tools are on for visitors, so anyone can read the site’s elements, state and interactions'
    },
    advanced: {
      count: stateProblems,
      tone: 'caution',
      label: `${String(stateProblems)} state ${stateProblems === 1 ? 'list contradicts' : 'lists contradict'} another`
    }
  };
};

export default useSettingsAttention;
