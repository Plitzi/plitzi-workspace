import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, use, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { AI_CRAWLER_KINDS, isAiCrawlerKind } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import CrawlerKind from './components/CrawlerKind';

import type { AiCrawlerKind } from '@plitzi/sdk-shared/schema';

/**
 * What search engines and assistants may read of the site, and the files they read it from: `robots.txt`, the AI
 * crawlers it turns away and `llms.txt` (`security.txt` is Security's). Each left empty is the site's own default, and says so. Saved
 * to the draft as it changes.
 */
const SearchSettings = () => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { eventBridge } = use(EventBridgeContext);
  const [robotsTxt, setRobotsTxt] = useState(settings.robotsTxt ?? '');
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
      description="What search engines and AI assistants can read on your site. By default, they can read every public page."
    >
      <ViewSection
        id="assistants"
        title="AI crawlers"
        description="Which kinds of AI crawler can read the site. The ones you turn off are blocked in robots.txt, which well-behaved crawlers respect."
        rows
      >
        {AI_CRAWLER_KINDS.map(kind => (
          <CrawlerKind key={kind} kind={kind} blocked={blocked.includes(kind)} onChange={handleCrawler} />
        ))}
      </ViewSection>
      <ViewSection
        id="crawl-files"
        title="Files for crawlers"
        description="These are created from your pages until you write your own. To keep a single page out of search, use Search & sharing in its settings."
        rows
      >
        <SettingRow
          layout="stack"
          label="robots.txt"
          description="Which addresses search engines can visit. Leave it empty to allow every page and link to /sitemap.xml, the list of public pages."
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
          description="A guide to the site for AI assistants. Leave it empty to create one from the SEO title and description of each public page. If assistants are blocked, there is none."
          htmlFor="llmsTxt"
        >
          <TextArea
            size="sm"
            id="llmsTxt"
            name="llmsTxt"
            placeholder={
              '# Your site\n\n> What it is, in one sentence.\n\n## Pages\n\n- [Home](https://example.com/): …'
            }
            rows={5}
            value={llmsTxt}
            onChange={handleLlms}
          />
        </SettingRow>
      </ViewSection>
      <p className="text-ui-fg-subtle text-xs">
        Changes are saved to the draft as you make them. They go live with your next publish.
      </p>
    </ViewPage>
  );
};

export default SearchSettings;
