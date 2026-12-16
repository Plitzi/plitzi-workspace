import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';

/**
 * What the Plitzi address keeps to beside its script policy, said for what it is: its https and framing are Plitzi's,
 * as on every Plitzi address, and who may see it is chosen in Publish.
 */
const OwnAddress = () => (
  <ViewSection
    id="own-address"
    title="Https, framing and who sees it"
    description="Your Plitzi address has none of these to set: a domain of your own chooses its https and framing."
    rows
  >
    <SettingRow
      label="Https and framing"
      description="Plitzi’s, as on every Plitzi address: always https, and shown in a frame only by your own domains."
    >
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
