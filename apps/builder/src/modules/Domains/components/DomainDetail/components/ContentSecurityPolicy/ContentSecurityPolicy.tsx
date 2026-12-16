import Button from '@plitzi/plitzi-ui/Button';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useMemo, useState } from 'react';

import { CONTENT_SECURITY_DIRECTIVES } from '@plitzi/sdk-shared/responseSecurity';
import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Notice from '@pmodules/App/components/Notice';
import SettingGroup from '@pmodules/App/components/SettingGroup';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { contentSecurityOfForm, CSP_MODE_WORDS, CSP_MODES, sourcesText } from '../../../../security';
import CspReports from '../CspReports';
import SourceField from '../SourceField';

import type { CspModeChoice } from '../../../../security';
import type { SpaceCspMode, SpaceCspReport } from '@plitzi/sdk-shared';
import type { ContentSecurity, ContentSecurityDirective } from '@plitzi/sdk-shared/responseSecurity';
import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';
import type { ChangeEvent } from 'react';

export type ContentSecurityPolicyProps = {
  domain: string;
  /** Its own mode, none for Plitzi's default. */
  cspMode: SpaceCspMode | null;
  contentSecurity: ContentSecurity;
  /** What Plitzi's default is now. */
  defaultMode: SpaceCspMode;
  /** What the browsers reported on this domain's own pages this week. */
  reports: SpaceCspReport[];
  onSaved: () => void;
};

const fieldsOf = (security: ContentSecurity): Partial<Record<ContentSecurityDirective, string>> =>
  Object.fromEntries(CONTENT_SECURITY_DIRECTIVES.map(directive => [directive, sourcesText(security[directive])]));

/**
 * The domain's Content-Security-Policy in one place: its mode — Plitzi's default, reported, enforced or off — what it
 * allows kind by kind, scripts first, and what its own pages reported this week, which decides whether to enforce it.
 * Saved together, apart from the draft: it holds the published pages at once.
 */
const ContentSecurityPolicy = ({
  domain,
  cspMode,
  contentSecurity,
  defaultMode,
  reports,
  onSaved
}: ContentSecurityPolicyProps) => {
  const { mutate } = useBuilderNetwork();
  const keptMode: CspModeChoice = cspMode ?? 'inherit';
  const [mode, setMode] = useState<CspModeChoice>(keptMode);
  const [fields, setFields] = useState(() => fieldsOf(contentSecurity));
  const [upgrade, setUpgrade] = useState(contentSecurity.upgradeInsecureRequests === true);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const asked = contentSecurityOfForm(fields, upgrade);
  const kept = contentSecurityOfForm(fieldsOf(contentSecurity), contentSecurity.upgradeInsecureRequests === true);
  const changed = mode !== keptMode || JSON.stringify(asked) !== JSON.stringify(kept);
  const chosen = mode === 'inherit' ? defaultMode : mode;
  const wouldRefuse = reports.filter(report => report.disposition === 'report').length;

  const options = useMemo(
    (): ChoiceCardsOption<CspModeChoice>[] => [
      {
        value: 'inherit',
        label: 'Plitzi’s default',
        description: `${CSP_MODE_WORDS[defaultMode].label} now, and whatever Plitzi holds a domain to later.`
      },
      ...CSP_MODES.map(each => ({
        value: each,
        label: CSP_MODE_WORDS[each].label,
        description: CSP_MODE_WORDS[each].description
      }))
    ],
    [defaultMode]
  );

  const handleMode = useCallback((value: CspModeChoice) => {
    setMode(value);
    setSaid(undefined);
  }, []);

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
    const response = await mutate(
      'SpaceSetDomainSecurity',
      { domain, cspMode: mode === 'inherit' ? null : mode, contentSecurity: asked },
      true,
      false
    );
    setSaving(false);
    if (response.result) {
      // As the server kept it: each kind's sources once, in its words.
      const saved = response.result.security;
      setMode(saved.cspMode ?? 'inherit');
      setFields(fieldsOf(saved.contentSecurity));
      setUpgrade(saved.contentSecurity.upgradeInsecureRequests === true);
      setSaid({ tone: 'success', words: `Saved. ${domain} is held to it now.` });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'It was not saved.') });
    }
  }, [asked, domain, mode, mutate, onSaved]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="content-security-policy"
      title="Content-Security-Policy"
      description="What this domain’s pages may run and load, and whether what breaks it is reported or refused. Each domain has its own: what one loads never decides another’s."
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
      <div className="flex flex-col gap-3 px-5 py-4">
        <ChoiceCards
          name="cspMode"
          label={`Content-Security-Policy mode of ${domain}`}
          options={options}
          value={mode}
          onChange={handleMode}
        />
        {chosen === 'enforce' && wouldRefuse > 0 && (
          <Notice tone="caution">
            {`${String(wouldRefuse)} ${wouldRefuse === 1 ? 'thing' : 'things'} reported on ${domain} this week would be refused: check the list below before you enforce it.`}
          </Notice>
        )}
      </div>
      <SettingGroup title="What its pages may run and load">
        <span className="text-ui-fg-subtle px-5 pt-2 text-xs leading-relaxed">
          Beside this domain itself — addresses (https://cdn.example.com, *.example.com), data:, blob: or
          &apos;none&apos;. Listing scripts replaces Plitzi’s trust in what the site’s own scripts load: add every
          script source the pages use; Plitzi keeps its own. Empty, each says what Plitzi sends.
        </span>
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
      </SettingGroup>
      <div className="flex flex-col gap-3 px-5 py-4">
        {said && <Notice tone={said.tone}>{said.words}</Notice>}
        <CspReports reports={reports} />
      </div>
    </ViewSection>
  );
};

export default ContentSecurityPolicy;
