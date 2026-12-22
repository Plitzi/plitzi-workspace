import { useCallback, useMemo, useState } from 'react';

import { sketchPageDifferences } from '@plitzi/sdk-authoring';

import ChoiceField from '../ChoiceField';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ComparePagesProps = {
  page: SketchPage;
  pages: Record<string, SketchPage>;
};

/** This page beside another of the sketch: what only one holds, what both say or show differently, what each tries. */
const ComparePages = ({ page, pages }: ComparePagesProps) => {
  const [otherId, setOtherId] = useState('');
  const others = useMemo(
    () => Object.values(pages).filter(each => each.id !== page.id && each.source.kind !== 'loose'),
    [page.id, pages]
  );
  const other = Object.hasOwn(pages, otherId) && otherId !== page.id ? pages[otherId] : undefined;
  const differences = useMemo(() => (other ? sketchPageDifferences(page, other) : undefined), [other, page]);

  const handleOther = useCallback((_name: string, value: string) => setOtherId(value), []);

  if (others.length === 0) {
    return null;
  }

  const lines = differences
    ? [
        ...differences.tries.map(line => `Tries ${line}`),
        ...differences.changed,
        ...differences.onlyHere.map(label => `Only here: ${label}`),
        ...differences.onlyThere.map(label => `Only there: ${label}`)
      ]
    : [];

  return (
    <div className="flex flex-col gap-2">
      <ChoiceField
        name="compare"
        label="Compare with"
        value={otherId}
        options={[
          { value: '', label: 'Another page…' },
          ...others.map(each => ({ value: each.id, label: each.title }))
        ]}
        onChange={handleOther}
      />
      {other && lines.length === 0 && <p className="text-ui-fg-subtle text-xs">They have the same content.</p>}
      {lines.length > 0 && (
        <ul
          className="text-ui-fg-muted flex flex-col gap-1 text-xs"
          aria-label={`Compared with “${other?.title ?? ''}”`}
        >
          {lines.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ComparePages;
