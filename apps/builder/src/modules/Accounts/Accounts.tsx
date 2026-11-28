import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import PlanNotice from '@pmodules/Space/components/PlanNotice';
import DataKeyExport from '@pmodules/Tenants/components/DataKeyExport';
import StoreChoice from '@pmodules/Tenants/components/StoreChoice';

import type { StoreValue } from '@pmodules/Tenants/components/StoreChoice';

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * The space's own accounts (RFC 0035 §7): on its host, people sign up and in with accounts of the space's own — nobody's
 * Plitzi account — their addresses sealed under the space's key, their emails sent in its name. Off, the host signs in
 * with Plitzi accounts again, and the accounts it made are kept.
 */
const Accounts = () => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { data: tenancy, mutate } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);
  const { data: credentials = [] } = useGraphQL('SpaceCredentials', result =>
    result?.SpaceCredentials.edges.filter(credential => credential.provider === 'smtp')
  );
  const [mailCredential, setMailCredential] = useState<string | undefined>();
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();
  const [where, setWhere] = useState<StoreValue | undefined>();
  const accounts = tenancy?.accounts;
  const chosen = mailCredential ?? accounts?.mailCredential ?? '';
  const kept: StoreValue = { store: accounts?.store ?? 'platform', credential: accounts?.credential ?? null };
  const keptIn = where ?? kept;

  const save = useCallback(
    async (enabled: boolean) => {
      const response = await mutateNetwork('SpaceSetAccounts', {
        enabled,
        mailCredential: chosen || null,
        store: keptIn.store,
        credential: keptIn.credential
      });
      if (!response.success || !response.result) {
        setSaid({ tone: 'danger', text: messageOf(response.error, 'Nothing was saved.') });

        return;
      }

      setSaid({
        tone: 'success',
        text: enabled
          ? 'Saved: the site signs its people in with its own accounts from the next request.'
          : 'The site signs in with Plitzi accounts again. Its own accounts are kept, for when you turn this on again.'
      });
      setWhere(undefined);
      await mutate({ SpaceTenancy: response.result }, { revalidate: false });
    },
    [chosen, keptIn, mutate, mutateNetwork]
  );

  const handleSave = useCallback(() => save(true), [save]);
  const handleTurnOff = useCallback(() => save(false), [save]);

  return (
    <ViewPage
      className="gap-8"
      description="Let the people of your site sign up and in with accounts of its own — not Plitzi accounts — kept sealed, and emailed in its name."
    >
      <PlanNotice capability="spaceAccounts" meanwhile="Its accounts keep signing in; new sign-ups are refused." />
      {accounts && (
        <ViewSection title="Its own accounts">
          <span className="text-ui-fg-subtle text-xs">
            {accounts.enabled
              ? 'On: /auth on the site signs in its own people. What they may do is the roles you give them — Visitors, and each business’s people in Tenants.'
              : 'Off: the site signs people in with their Plitzi account.'}
          </span>
          <Select
            size="sm"
            name="mailCredential"
            value={chosen}
            onChange={setMailCredential}
            label="Its emails — the address to confirm, the password to reset — go out through"
          >
            <option value="">No server: none is sent</option>
            {credentials.map(credential => (
              <option key={credential.identifier} value={credential.identifier}>
                {credential.name}
              </option>
            ))}
          </Select>
          {!chosen && (
            <Notice tone="caution">
              With no SMTP server, nobody is sent the email that confirms their address — and an unconfirmed account
              holds no role. Add one in Credentials.
            </Notice>
          )}
          <StoreChoice what="accounts" kept={kept} value={keptIn} onChange={setWhere} />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave}>
              {accounts.enabled ? 'Save' : 'Turn on'}
            </Button>
            {accounts.enabled && (
              <Button size="sm" intent="secondary" onClick={handleTurnOff}>
                Turn off
              </Button>
            )}
          </div>
          {said && <Notice tone={said.tone}>{said.text}</Notice>}
        </ViewSection>
      )}
      {tenancy && (tenancy.store === 'database' || tenancy.accounts.store === 'database') && <DataKeyExport />}
    </ViewPage>
  );
};

export default Accounts;
