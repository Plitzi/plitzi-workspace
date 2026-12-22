import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { framingSitesOf, framingSitesText, HSTS_VALUES, HSTS_WORDS, isHsts } from '../../../../security';

import type { SpaceDomainHsts, SpaceDomainSecurity } from '@plitzi/sdk-shared';

export type DomainSecurityProps = {
  domain: string;
  security: SpaceDomainSecurity;
  onSaved: () => void;
};

/**
 * What one domain of the space's own holds its pages to beside its Content-Security-Policy: how far browsers keep to https on it
 * (HSTS) and the sites that may show it in a frame. Saved together, apart from the draft.
 */
const DomainSecurity = ({ domain, security, onSaved }: DomainSecurityProps) => {
  const { mutate } = useBuilderNetwork();
  const keptSites = framingSitesText(security.frameAncestors);
  const [hsts, setHsts] = useState<SpaceDomainHsts>(security.hsts);
  const [sites, setSites] = useState(keptSites);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const changed = hsts !== security.hsts || sites.trim() !== keptSites;

  const handleHsts = useCallback((value: string) => {
    if (isHsts(value)) {
      setHsts(value);
      setSaid(undefined);
    }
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
      setSites(framingSitesText(saved.frameAncestors));
      setSaid({ tone: 'success', words: `Saved. It now applies to ${domain}.` });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'It was not saved.') });
    }
  }, [domain, hsts, mutate, onSaved, sites]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="domain-security"
      title="HTTPS and framing"
      description="Whether browsers always use https on this domain, and which other sites can show its pages in a frame."
      rows
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-ui-fg-subtle text-xs">
            Applies to the published site straight away, without publishing.
          </span>
          <Button size="sm" disabled={saving || !changed} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <SettingRow
        label="Always use https"
        description="Once a browser has visited over https, it will not open the domain over http for a year (HSTS). If you include sub-domains, all of them must support https too."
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
        layout="stack"
        label="Sites that can show it in a frame"
        description="One https address per line, such as https://shop.example. Your own domains are always allowed. All other sites are blocked (frame-ancestors)."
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
