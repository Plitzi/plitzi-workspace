import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { stateKeyProblems } from './components/AdvancedSettings/components/StateSettings/helpers';
import { percentOf, standingOf } from './components/StorageSettings/helpers';

import type { SpaceStorage } from '@plitzi/sdk-shared';

export type SettingsAttention = Partial<Record<string, { count: number; tone: 'caution' | 'danger'; label: string }>>;

const said = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

const keyTextOf = (keys: unknown): string => (Array.isArray(keys) ? keys.join(', ') : '');

/** What the storage asks for, while it does: nothing for a space whose plan has none and that keeps nothing there. */
const storageAttention = (storage: SpaceStorage | null | undefined): SettingsAttention => {
  const standing = storage ? standingOf(storage) : 'fine';
  if (!storage || standing === 'fine' || standing === 'none') {
    return {};
  }

  const labels = {
    closed: 'The server code is out of reach until the space has a plan again',
    ending: 'The plan ended: the server code goes out of reach',
    full: 'The storage is full, so saves are refused',
    nearly: `${String(percentOf(storage))}% of the storage is used`
  };

  return {
    storage: {
      count: 1,
      tone: standing === 'closed' || standing === 'full' ? 'danger' : 'caution',
      label: labels[standing]
    }
  };
};

/**
 * What each page of Settings holds that asks for a look, by its id — so its entry in the menu says it, and a warning is
 * never found only by opening the page it is on: a site with no name or language, its own accounts sending no email, a
 * tenants contract that does not read, a storage nearly full or out of reach, dev tools left on for visitors or state lists that contradict each other.
 */
const useSettingsAttention = (): SettingsAttention => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { data: tenancy } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);

  const { data: storage } = useGraphQL('SpaceStorage', result => result?.SpaceStorage);

  const identity = [settings.siteName, settings.language].filter(value => !said(value)).length;
  const mailless = tenancy?.accounts.enabled === true && !tenancy.accounts.mailCredential;
  const contract = settings.tenants === undefined ? undefined : checkTenantsContract(settings.tenants);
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
    ...storageAttention(storage),
    site: { count: identity, tone: 'caution', label: `${String(identity)} of its name and language not set` },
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
