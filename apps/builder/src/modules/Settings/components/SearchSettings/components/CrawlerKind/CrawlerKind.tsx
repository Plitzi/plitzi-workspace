import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback } from 'react';

import { AI_CRAWLER_KIND_LABEL, AI_CRAWLERS } from '@plitzi/sdk-shared/schema';
import SettingRow from '@pmodules/App/components/SettingRow';

import type { AiCrawlerKind } from '@plitzi/sdk-shared/schema';
import type { ChangeEvent } from 'react';

export type CrawlerKindProps = {
  kind: AiCrawlerKind;
  /** Kept out of the site: robots.txt turns its crawlers away. */
  blocked: boolean;
  onChange: (kind: AiCrawlerKind, blocked: boolean) => void;
};

/** One kind of AI crawler, let in or kept out — the switch says "let in", the way a person thinks of it. */
const CrawlerKind = ({ kind, blocked, onChange }: CrawlerKindProps) => {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(kind, !event.target.checked),
    [kind, onChange]
  );
  const id = `crawlers-${kind}`;

  return (
    <SettingRow
      label={AI_CRAWLER_KIND_LABEL[kind]}
      description={`${AI_CRAWLERS[kind].slice(0, 3).join(', ')}…`}
      htmlFor={id}
    >
      <div className="flex justify-end">
        <Switch id={id} name={`blockAiCrawlers-${kind}`} size="sm" checked={!blocked} onChange={handleChange} />
      </div>
    </SettingRow>
  );
};

export default CrawlerKind;
