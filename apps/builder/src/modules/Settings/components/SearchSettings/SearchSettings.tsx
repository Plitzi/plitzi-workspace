import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, use, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { AI_CRAWLER_KINDS, isAiCrawlerKind } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Disclosure from '@pmodules/App/components/Disclosure';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import CrawlerKind from './components/CrawlerKind';

import type { AiCrawlerKind } from '@plitzi/sdk-shared/schema';

/**
 * What search engines and assistants may read of the site, and the files they read it from: `robots.txt`, the AI
 * crawlers it turns away, `llms.txt` and `security.txt`. Each left empty is the site's own default, and says so. Saved
 * to the draft as it changes.
 */
const SearchSettings = () => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { eventBridge } = use(EventBridgeContext);
  const [robotsTxt, setRobotsTxt] = useState(settings.robotsTxt ?? '');
  const [securityTxt, setSecurityTxt] = useState(settings.securityTxt ?? '');
  const [llmsTxt, setLlmsTxt] = useState(settings.llmsTxt ?? '');
  const [blocked, setBlocked] = useState<AiCrawlerKind[]>(() =>
    Array.isArray(settings.blockAiCrawlers) ? settings.blockAiCrawlers.filter(isAiCrawlerKind) : []
  );

  const save = useCallback(
    (name: string, value: unknown) => void eventBridge.emit('main', 'schemaUpdateSettings', value, name),
    [eventBridge]
  );

  const handleRobots = useCallback(
    (value: string) => {
      setRobotsTxt(value);
      save('robotsTxt', value === '' ? undefined : value);
    },
    [save]
  );

  const handleSecurity = useCallback(
    (value: string) => {
      setSecurityTxt(value);
      save('securityTxt', value === '' ? undefined : value);
    },
    [save]
  );

  const handleLlms = useCallback(
    (value: string) => {
      setLlmsTxt(value);
      save('llmsTxt', value === '' ? undefined : value);
    },
    [save]
  );

  // Each kind its owner's to decide. None kept out is the setting left out, never an empty list carried for nothing.
  const handleCrawler = useCallback(
    (kind: AiCrawlerKind, keptOut: boolean) => {
      const next = AI_CRAWLER_KINDS.filter(each => (each === kind ? keptOut : blocked.includes(each)));
      setBlocked(next);
      save('blockAiCrawlers', next.length > 0 ? next : undefined);
    },
    [blocked, save]
  );

  return (
    <ViewPage
      narrow
      title="Search & AI"
      description="What search engines and AI assistants may read of your site. Left as they are, they read every public page."
    >
      <ViewSection
        id="assistants"
        title="AI crawlers"
        description="Which kinds of AI crawler may read the site. A kind switched off is turned away in robots.txt, which well-behaved crawlers keep to."
        rows
      >
        {AI_CRAWLER_KINDS.map(kind => (
          <CrawlerKind key={kind} kind={kind} blocked={blocked.includes(kind)} onChange={handleCrawler} />
        ))}
      </ViewSection>
      <ViewSection
        id="crawl-files"
        title="Files for crawlers"
        description="The site writes each of these from its pages until you write your own. A page kept out of search says so itself, under Search & sharing in its settings."
        rows
      >
        <SettingRow
          layout="stack"
          label="robots.txt"
          description="Which addresses search engines may visit. Empty, every page — and it names /sitemap.xml, the site’s public pages."
          htmlFor="robotsTxt"
        >
          <TextArea
            size="sm"
            id="robotsTxt"
            name="robotsTxt"
            placeholder={'User-agent: *\nAllow: /'}
            rows={4}
            value={robotsTxt}
            onChange={handleRobots}
          />
        </SettingRow>
        <SettingRow
          layout="stack"
          label="llms.txt"
          description="The index an assistant reads to find its way around. Empty, the site writes one from each public page’s SEO title and description — none with assistants kept out."
          htmlFor="llmsTxt"
        >
          <TextArea
            size="sm"
            id="llmsTxt"
            name="llmsTxt"
            placeholder={'# Your site\n\n> What it is, in a sentence.\n\n## Pages\n\n- [Home](https://example.com/): …'}
            rows={5}
            value={llmsTxt}
            onChange={handleLlms}
          />
        </SettingRow>
        <Disclosure
          label="security.txt"
          summary={securityTxt === '' ? 'None published' : 'Published at /.well-known/security.txt'}
          defaultOpen={securityTxt !== ''}
        >
          <SettingRow
            layout="stack"
            label="Where to report a flaw"
            description="Whoever finds a security flaw in the site writes to you here, at /.well-known/security.txt. Empty, that address answers that the site publishes none."
            htmlFor="securityTxt"
          >
            <TextArea
              size="sm"
              id="securityTxt"
              name="securityTxt"
              placeholder={'Contact: mailto:security@example.com\nExpires: 2027-12-31T23:00:00.000Z'}
              rows={3}
              value={securityTxt}
              onChange={handleSecurity}
            />
          </SettingRow>
        </Disclosure>
      </ViewSection>
      <p className="text-ui-fg-subtle text-xs">Saved to the draft as you change it; your next publish takes it live.</p>
    </ViewPage>
  );
};

export default SearchSettings;
