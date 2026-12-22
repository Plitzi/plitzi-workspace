import clsx from 'clsx';

import type { SpaceVersionContents } from '@plitzi/sdk-shared';

export type PluginListProps = { plugins: SpaceVersionContents['plugins'] };

/** Each installed plugin, and whether it can be taken out as code or only as it was built. */
const PluginList = ({ plugins }: PluginListProps) => (
  <ul className="flex flex-wrap gap-1.5">
    {plugins.map(plugin => (
      <li
        key={plugin.type}
        className={clsx(
          'rounded-full border px-2 py-0.5 text-[11px]',
          plugin.source
            ? 'border-primary-200 text-primary-700 dark:border-primary-800 dark:text-primary-300'
            : 'border-ui-line-strong text-ui-fg-subtle'
        )}
        title={
          plugin.source
            ? 'Stored with its source code'
            : 'Stored without its source code. Upload it again from its source'
        }
      >
        {plugin.type}
        {!plugin.source && <span className="ml-1 opacity-70">no source</span>}
      </li>
    ))}
  </ul>
);

export default PluginList;
