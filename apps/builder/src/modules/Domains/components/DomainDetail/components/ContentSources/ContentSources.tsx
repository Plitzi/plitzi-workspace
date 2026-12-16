import Button from '@plitzi/plitzi-ui/Button';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useState } from 'react';

import { CONTENT_SECURITY_DIRECTIVES } from '@plitzi/sdk-shared/responseSecurity';
import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { contentSecurityOfForm, sourcesText } from '../../../../security';
import SourceField from '../SourceField';

import type { ContentSecurity, ContentSecurityDirective } from '@plitzi/sdk-shared/responseSecurity';
import type { ChangeEvent } from 'react';

export type ContentSourcesProps = {
  domain: string;
  kept: ContentSecurity;
  onSaved: () => void;
};

const fieldsOf = (security: ContentSecurity): Partial<Record<ContentSecurityDirective, string>> =>
  Object.fromEntries(CONTENT_SECURITY_DIRECTIVES.map(directive => [directive, sourcesText(security[directive])]));

/**
 * The domain's Content-Security-Policy, kind by kind — scripts first — beside the domain itself: sent with its script
 * policy and as it is, reported while it reports (what a list misses shows in its reports), refused once enforced.
 */
const ContentSources = ({ domain, kept, onSaved }: ContentSourcesProps) => {
  const { mutate } = useBuilderNetwork();
  const [fields, setFields] = useState(() => fieldsOf(kept));
  const [upgrade, setUpgrade] = useState(kept.upgradeInsecureRequests === true);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const asked = contentSecurityOfForm(fields, upgrade);
  const changed =
    JSON.stringify(asked) !==
    JSON.stringify(contentSecurityOfForm(fieldsOf(kept), kept.upgradeInsecureRequests === true));

  const handleField = useCallback((directive: ContentSecurityDirective, value: string) => {
    setFields(current => ({ ...current, [directive]: value }));
    setSaid(undefined);
  }, []);

  const handleUpgrade = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setUpgrade(event.target.checked);
    setSaid(undefined);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaid(undefined);
    const response = await mutate('SpaceSetDomainSecurity', { domain, contentSecurity: asked }, true, false);
    setSaving(false);
    if (response.result) {
      // As the server kept them: each kind's sources once, in its words.
      const saved = response.result.security.contentSecurity;
      setFields(fieldsOf(saved));
      setUpgrade(saved.upgradeInsecureRequests === true);
      setSaid({ tone: 'success', words: `Saved. ${domain} is held to them now.` });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'They were not saved.') });
    }
  }, [asked, domain, mutate, onSaved]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="content-sources"
      title="Content-Security-Policy"
      description="Where each kind of content its pages load may come from, beside this domain itself — addresses (https://cdn.example.com, *.example.com), data:, blob: or 'none'. Listing scripts replaces Plitzi’s trust in what the site’s own scripts load: add every script source the pages use; Plitzi keeps its own. Empty, each says what Plitzi sends. They follow the script policy: reported while it reports, refused once it is enforced."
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
      {CONTENT_SECURITY_DIRECTIVES.map(directive => (
        <SourceField key={directive} directive={directive} value={fields[directive] ?? ''} onChange={handleField} />
      ))}
      <SettingRow
        label="Upgrade http requests to https"
        description="Every http: address a page asks for is asked over https instead — an old image or script link included."
        htmlFor="upgradeInsecureRequests"
      >
        <div className="flex justify-end">
          <Switch
            id="upgradeInsecureRequests"
            name="upgradeInsecureRequests"
            size="sm"
            checked={upgrade}
            onChange={handleUpgrade}
          />
        </div>
      </SettingRow>
      {said && (
        <div className="px-5 py-3">
          <Notice tone={said.tone}>{said.words}</Notice>
        </div>
      )}
    </ViewSection>
  );
};

export default ContentSources;
