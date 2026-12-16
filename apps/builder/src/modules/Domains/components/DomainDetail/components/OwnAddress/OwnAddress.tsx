import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';

import { CSP_MODE_WORDS } from '../../../../security';

import type { SpaceCspMode } from '@plitzi/sdk-shared';

export type OwnAddressProps = {
  /** The Content-Security-Policy mode Plitzi holds its addresses to; none while it is read. */
  policy: SpaceCspMode | undefined;
};

/**
 * The Plitzi address, said for what it is: Plitzi's to secure, as every Plitzi address — its Content-Security-Policy, https and
 * framing are the platform's, never a space's — and who may see it is chosen in Publish.
 */
const OwnAddress = ({ policy }: OwnAddressProps) => (
  <ViewSection
    id="own-address"
    title="What Plitzi holds it to"
    description="Your Plitzi address is Plitzi’s to secure, as every Plitzi address: none of this is set here. A domain of your own sets its own."
    rows
  >
    <SettingRow
      label="Content-Security-Policy"
      description="What its pages may run and load, the same on every Plitzi address: what it does not allow is refused."
    >
      <span className="text-ui-fg-subtle text-right text-xs">
        {policy ? `Plitzi’s: ${CSP_MODE_WORDS[policy].label.toLowerCase()}` : 'Set by Plitzi'}
      </span>
    </SettingRow>
    <SettingRow label="Https and framing" description="Always https, and shown in a frame only by your own domains.">
      <span className="text-ui-fg-subtle text-right text-xs">Set by Plitzi</span>
    </SettingRow>
    <SettingRow
      label="Who can see it"
      description="Everybody, or whoever has one of the space’s Site passwords — chosen beside it in Publish, in the header."
    >
      <span className="text-ui-fg-subtle text-right text-xs">In Publish</span>
    </SettingRow>
  </ViewSection>
);

export default OwnAddress;
