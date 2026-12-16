import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import {
  framingSitesOf,
  framingSitesText,
  HSTS_VALUES,
  HSTS_WORDS,
  isHsts,
  isScriptPolicy,
  SCRIPT_POLICIES,
  SCRIPT_POLICY_WORDS
} from '@pmodules/Settings/components/SecuritySettings/helpers';

import type { SpaceDomainHsts, SpaceDomainSecurity, SpaceScriptPolicy } from '@plitzi/sdk-shared';
import type { DomainScriptPolicyChoice } from '@pmodules/Settings/components/SecuritySettings/helpers';

export type DomainSecurityProps = {
  domain: string;
  security: SpaceDomainSecurity;
  /** What a page of the site is held to where the domain says nothing of its own. */
  sitePolicy: SpaceScriptPolicy;
  onSaved: () => void;
};

/**
 * What one domain of the space's own holds its pages to: how far browsers keep to https on it (HSTS), its script policy
 * — the site's unless it says its own — and the sites that may show it in a frame. Saved together, apart from the draft.
 */
const DomainSecurity = ({ domain, security, sitePolicy, onSaved }: DomainSecurityProps) => {
  const { mutate } = useBuilderNetwork();
  const keptPolicy: DomainScriptPolicyChoice = security.scriptPolicy ?? 'site';
  const keptSites = framingSitesText(security.frameAncestors);
  const [hsts, setHsts] = useState<SpaceDomainHsts>(security.hsts);
  const [policy, setPolicy] = useState<DomainScriptPolicyChoice>(keptPolicy);
  const [sites, setSites] = useState(keptSites);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const changed = hsts !== security.hsts || policy !== keptPolicy || sites.trim() !== keptSites;

  const handleHsts = useCallback((value: string) => {
    if (isHsts(value)) {
      setHsts(value);
      setSaid(undefined);
    }
  }, []);

  const handlePolicy = useCallback((value: string) => {
    setPolicy(isScriptPolicy(value) ? value : 'site');
    setSaid(undefined);
  }, []);

  const handleSites = useCallback((value: string) => {
    setSites(value);
    setSaid(undefined);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaid(undefined);
    const response = await mutate(
      'SpaceSetDomainSecurity',
      {
        domain: domain,
        hsts,
        scriptPolicy: policy === 'site' ? null : policy,
        frameAncestors: framingSitesOf(sites)
      },
      true,
      false
    );
    setSaving(false);
    if (response.result) {
      // As the server kept it: the sites in its words (lower case, no trailing slash), so the form reads as saved.
      const saved = response.result.security;
      setHsts(saved.hsts);
      setPolicy(saved.scriptPolicy ?? 'site');
      setSites(framingSitesText(saved.frameAncestors));
      setSaid({ tone: 'success', words: `Saved. ${domain} is held to it now.` });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'It was not saved.') });
    }
  }, [domain, hsts, mutate, onSaved, policy, sites]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="domain-security"
      title="Security"
      description="What browsers hold this domain’s pages to. The site’s own script policy is in Settings → Security."
      rows
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-ui-fg-subtle text-xs">Applies to the published site at once; no publish needed.</span>
          <Button size="sm" disabled={saving || !changed} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <SettingRow
        label="Keep browsers on https"
        description="Once a browser has visited over https, it never opens the domain over http again, for a year (HSTS). With its sub-domains, every one of them must serve https too."
        htmlFor={'domainHsts'}
      >
        <Select size="sm" id={'domainHsts'} name="hsts" value={hsts} onChange={handleHsts}>
          {HSTS_VALUES.map(value => (
            <option key={value} value={value}>
              {HSTS_WORDS[value]}
            </option>
          ))}
        </Select>
      </SettingRow>
      <SettingRow
        label="Script policy"
        description="The site’s, unless this domain needs its own: report only while a page here still runs scripts the site’s would refuse."
        htmlFor={'domainScriptPolicy'}
      >
        <Select size="sm" id={'domainScriptPolicy'} name="scriptPolicy" value={policy} onChange={handlePolicy}>
          <option value="site">{`The site’s (${SCRIPT_POLICY_WORDS[sitePolicy].label})`}</option>
          {SCRIPT_POLICIES.map(value => (
            <option key={value} value={value}>
              {SCRIPT_POLICY_WORDS[value].label}
            </option>
          ))}
        </Select>
      </SettingRow>
      <SettingRow
        layout="stack"
        label="Sites that may show it in a frame"
        description="One https address a line, like https://shop.example. Your own domains always may; any other site is refused (frame-ancestors)."
        htmlFor={'domainFrameAncestors'}
      >
        <TextArea
          size="sm"
          id={'domainFrameAncestors'}
          name="frameAncestors"
          placeholder="https://partner.example"
          rows={3}
          value={sites}
          onChange={handleSites}
        />
      </SettingRow>
      {said && (
        <div className="px-5 py-3">
          <Notice tone={said.tone}>{said.words}</Notice>
        </div>
      )}
    </ViewSection>
  );
};

export default DomainSecurity;
