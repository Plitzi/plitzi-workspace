import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, use, useMemo, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { pageAccessOf } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Disclosure from '@pmodules/App/components/Disclosure';
import Notice from '@pmodules/App/components/Notice';
import SaveBar from '@pmodules/App/components/SaveBar';
import SettingGroup from '@pmodules/App/components/SettingGroup';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import PlanNotice from '@pmodules/Space/components/PlanNotice';
import DataKeyExport from '@pmodules/Tenants/components/DataKeyExport';

import ApiFields from './components/ApiFields';
import SiteAccountsFields from './components/SiteAccountsFields';
import WithheldPage from './components/WithheldPage';
import {
  API_SETTINGS,
  changesOf,
  consequenceOf,
  draftOf,
  EMPTY_API,
  modeOf,
  providerOf,
  SIGN_IN_MODES,
  SITE_ACCOUNT_PATHS
} from './helpers';

import type { ApiSetting, SessionGate, SignInDraft, SignInEdits, SignInMode } from './helpers';
import type { StoreValue } from '@pmodules/Tenants/components/StoreChoice';

/**
 * How the site signs people in, chosen as one of four ways — none, Plitzi accounts, its own accounts, your own API —
 * each with only the settings it reads beneath it. Every change waits for Save: it can sign everybody out, and the
 * card says so before. Which pages need a signed-in visitor, and what the others see, follows; it saves as it changes.
 */
const SignInSettings = () => {
  const [[settings, flat, pageIds]] = useBuilderStore(['schema.settings', 'schema.flat', 'schema.pages']);
  const { eventBridge } = use(EventBridgeContext);
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { data: tenancy, mutate: mutateTenancy } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);
  const [edits, setEdits] = useState<SignInEdits>({});
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();

  const accounts = tenancy?.accounts;
  const keptIn = useMemo<StoreValue>(
    () => ({ store: accounts?.store ?? 'platform', credential: accounts?.credential ?? null }),
    [accounts]
  );
  const saved = useMemo<SignInDraft>(
    () => ({
      mode: modeOf(settings.userProvider, accounts?.enabled ?? false),
      tokenStorage: settings.tokenStorage || 'localStorage',
      api: Object.fromEntries(API_SETTINGS.map(setting => [setting, settings[setting] ?? ''])) as Record<
        ApiSetting,
        string
      >,
      sessionGate: settings.sessionGate ?? 'optimistic',
      sessionRevalidateSeconds: settings.sessionRevalidateSeconds ? String(settings.sessionRevalidateSeconds) : '',
      mailCredential: accounts?.mailCredential ?? '',
      store: keptIn
    }),
    [settings, accounts, keptIn]
  );
  const draft = draftOf(saved, edits);
  const changes = changesOf(saved, draft);
  const guardedPages = pageIds.filter(id => Object.hasOwn(flat, id) && pageAccessOf(flat[id].attributes) !== undefined);
  const missingLogin = draft.mode === 'api' && draft.api.loginUrl.trim() === '';

  const edit = useCallback((next: SignInEdits) => {
    setSaid(undefined);
    setEdits(state => ({ ...state, ...next, api: { ...state.api, ...next.api } }));
  }, []);

  // Your own API starts empty from any other way: the site's own /auth is not an API of yours.
  const handleMode = useCallback(
    (mode: SignInMode) => edit(mode === 'api' && saved.mode !== 'api' ? { mode, api: EMPTY_API } : { mode }),
    [edit, saved.mode]
  );
  const handleApi = useCallback((setting: ApiSetting, value: string) => edit({ api: { [setting]: value } }), [edit]);
  const handleGate = useCallback(
    (value: string) => edit({ sessionGate: value === 'strict' ? 'strict' : ('optimistic' satisfies SessionGate) }),
    [edit]
  );
  const handleRevalidate = useCallback((value: string) => edit({ sessionRevalidateSeconds: value }), [edit]);
  const handleTokenStorage = useCallback((value: string) => edit({ tokenStorage: value }), [edit]);
  const handleMail = useCallback((value: string) => edit({ mailCredential: value }), [edit]);
  const handleStore = useCallback((value: StoreValue) => edit({ store: value }), [edit]);
  const handleDiscard = useCallback(() => {
    setEdits({});
    setSaid(undefined);
  }, []);

  const writeSchema = useCallback(() => {
    const emit = (name: string, value: unknown) => void eventBridge.emit('main', 'schemaUpdateSettings', value, name);
    const provider = providerOf(draft.mode);
    const modeChanged = draft.mode !== saved.mode;
    if (modeChanged) {
      // A new way starts with none of the old one's addresses.
      API_SETTINGS.forEach(setting => emit(setting, undefined));
      if (provider !== settings.userProvider) {
        emit('userProvider', provider);
      }
    }

    if (modeChanged && draft.mode === 'site') {
      Object.entries(SITE_ACCOUNT_PATHS).forEach(([setting, path]) => emit(setting, path));
    }

    if (draft.mode === 'api') {
      API_SETTINGS.filter(setting => modeChanged || saved.api[setting] !== draft.api[setting]).forEach(setting =>
        emit(setting, draft.api[setting].trim() === '' ? undefined : draft.api[setting].trim())
      );
      if (draft.sessionGate !== saved.sessionGate) {
        emit('sessionGate', draft.sessionGate);
      }

      if (draft.sessionRevalidateSeconds !== saved.sessionRevalidateSeconds) {
        const seconds = Number(draft.sessionRevalidateSeconds);
        emit('sessionRevalidateSeconds', Number.isFinite(seconds) && seconds > 0 ? seconds : undefined);
      }

      if (draft.tokenStorage !== saved.tokenStorage) {
        emit('tokenStorage', draft.tokenStorage);
      }
    }
  }, [eventBridge, draft, saved, settings.userProvider]);

  const writeAccounts = useCallback(async (): Promise<boolean> => {
    const response = await mutateNetwork('SpaceSetAccounts', {
      enabled: draft.mode === 'site',
      mailCredential: draft.mailCredential || null,
      store: draft.store.store,
      credential: draft.store.credential
    });
    if (!response.success || !response.result) {
      setSaid({ tone: 'danger', text: messageOf(response.error, 'The accounts could not be saved. Nothing changed.') });

      return false;
    }

    await mutateTenancy({ SpaceTenancy: response.result }, { revalidate: false });

    return true;
  }, [mutateNetwork, mutateTenancy, draft]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      // The accounts first: refused, the site's sign-in stays as it was, whole.
      if (changes.accounts && !(await writeAccounts())) {
        return;
      }

      if (changes.schema) {
        writeSchema();
      }

      setEdits({});
      setSaid({
        tone: 'success',
        text: `Saved: ${SIGN_IN_MODES.find(mode => mode.value === draft.mode)?.label ?? ''}. It goes live with your next publish.`
      });
    } finally {
      setSaving(false);
    }
  }, [changes, writeAccounts, writeSchema, draft.mode]);

  return (
    <ViewPage
      narrow
      title="Sign-in"
      description="Who can sign in to your site, and where their accounts are kept. Each page’s settings say if it needs a sign-in."
    >
      {draft.mode === 'site' && (
        <PlanNotice
          capability="spaceAccounts"
          meanwhile="Existing accounts can still sign in, but nobody new can sign up."
        />
      )}
      <ViewSection
        id="sign-in"
        title="How people sign in"
        rows
        footer={
          <SaveBar
            dirty={changes.any}
            saving={saving}
            disabled={missingLogin}
            note={missingLogin ? 'Add your API’s sign-in address.' : consequenceOf(saved, draft, guardedPages.length)}
            result={said && <Notice tone={said.tone}>{said.text}</Notice>}
            saveLabel="Save sign-in"
            onSave={handleSave}
            onDiscard={handleDiscard}
          />
        }
      >
        <div className="px-5 py-4">
          <ChoiceCards
            name="signInMode"
            label="How people sign in"
            options={SIGN_IN_MODES}
            value={draft.mode}
            onChange={handleMode}
          />
        </div>
        {draft.mode === 'site' && accounts && (
          <SettingGroup title="Your site’s accounts">
            <SiteAccountsFields
              mailCredential={draft.mailCredential}
              keptIn={keptIn}
              store={draft.store}
              onMailCredential={handleMail}
              onStore={handleStore}
            />
          </SettingGroup>
        )}
        {draft.mode === 'api' && (
          <SettingGroup title="Your API">
            <ApiFields
              values={draft.api}
              sessionGate={draft.sessionGate}
              sessionRevalidateSeconds={draft.sessionRevalidateSeconds}
              onChange={handleApi}
              onSessionGate={handleGate}
              onSessionRevalidate={handleRevalidate}
            />
          </SettingGroup>
        )}
        {draft.mode === 'api' && (
          <Disclosure
            label="How long the session lasts"
            summary={
              draft.tokenStorage === 'sessionStorage' ? 'Until the tab is closed' : 'Until it expires or they sign out'
            }
          >
            <SettingRow
              label="Kept"
              description="Across tabs and visits, or only while the tab stays open."
              htmlFor="tokenStorage"
            >
              <Select
                size="sm"
                id="tokenStorage"
                name="tokenStorage"
                value={draft.tokenStorage}
                onChange={handleTokenStorage}
              >
                <option value="localStorage">Until it expires or they sign out</option>
                <option value="sessionStorage">Until the tab is closed</option>
              </Select>
            </SettingRow>
          </Disclosure>
        )}
      </ViewSection>
      <WithheldPage />
      {tenancy && draft.mode === 'site' && tenancy.accounts.store === 'database' && <DataKeyExport />}
    </ViewPage>
  );
};

export default SignInSettings;
