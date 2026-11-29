import Select from '@plitzi/plitzi-ui/Select';

import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import StoreChoice from '@pmodules/Tenants/components/StoreChoice';

import type { StoreValue } from '@pmodules/Tenants/components/StoreChoice';

export type SiteAccountsFieldsProps = {
  mailCredential: string;
  /** Where the accounts are kept now, as the server said. */
  keptIn: StoreValue;
  store: StoreValue;
  onMailCredential: (value: string) => void;
  onStore: (value: StoreValue) => void;
};

/** Your site's accounts: what its emails are sent through, and where the accounts are kept. */
const SiteAccountsFields = ({ mailCredential, keptIn, store, onMailCredential, onStore }: SiteAccountsFieldsProps) => {
  const { data: smtp = [] } = useGraphQL('SpaceCredentials', result =>
    result?.SpaceCredentials.edges.filter(credential => credential.provider === 'smtp')
  );

  return (
    <>
      <SettingRow
        label="Emails are sent through"
        description="The one that confirms an address and the one that resets a password — one of your SMTP credentials."
        htmlFor="mailCredential"
      >
        <Select size="sm" id="mailCredential" name="mailCredential" value={mailCredential} onChange={onMailCredential}>
          <option value="">None — no email is sent</option>
          {smtp.map(credential => (
            <option key={credential.identifier} value={credential.identifier}>
              {credential.name}
            </option>
          ))}
        </Select>
        {mailCredential === '' && (
          <Notice tone="caution">
            Without one, nobody gets the email that confirms their address — and an unconfirmed account holds no role.
            Add an SMTP server in Server → Credentials.
          </Notice>
        )}
      </SettingRow>
      <SettingRow layout="stack" label="Where they are kept">
        <StoreChoice what="accounts" kept={keptIn} value={store} onChange={onStore} />
      </SettingRow>
    </>
  );
};

export default SiteAccountsFields;
