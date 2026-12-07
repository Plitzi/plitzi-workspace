import Notice from '@pmodules/App/components/Notice';

import type { ImportDropped } from './helpers';

export type TransformReportProps = {
  dropped: ImportDropped[];
  warnings: string[];
};

/**
 * What the import could not bring, and what the linter says of what it did — under the preview, before anything is
 * inserted: a rule left behind is said, never dropped silently.
 */
const TransformReport = ({ dropped, warnings }: TransformReportProps) => {
  if (dropped.length === 0 && warnings.length === 0) {
    return null;
  }

  return (
    <div className="border-ui-line flex max-h-48 flex-col gap-2 overflow-y-auto border-t p-2">
      {dropped.length > 0 && (
        <Notice tone="caution">
          <p className="font-medium">
            {dropped.length === 1 ? '1 thing was left behind' : `${String(dropped.length)} things were left behind`}
          </p>
          <ul className="mt-1 list-disc pl-4">
            {dropped.map(({ what, why }) => (
              <li key={`${what}|${why}`} className="text-xs">
                <code>{what}</code> — {why}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {warnings.length > 0 && (
        <Notice tone="info">
          <p className="font-medium">What the linter says of it</p>
          <ul className="mt-1 list-disc pl-4">
            {warnings.map(warning => (
              <li key={warning} className="text-xs">
                {warning}
              </li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
};

export default TransformReport;
