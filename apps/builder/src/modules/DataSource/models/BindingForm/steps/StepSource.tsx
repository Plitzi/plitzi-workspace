import ErrorMessage from '@plitzi/plitzi-ui/ErrorMessage';
import Form from '@plitzi/plitzi-ui/Form';
import clsx from 'clsx';

import { get } from '@plitzi/sdk-shared/helpers';

import type { SourceMeta } from '@plitzi/sdk-shared';

export type StepSourceProps = {
  sources: Record<string, SourceMeta>;
};

const StepSource = ({ sources }: StepSourceProps) => {
  return (
    <Form.Custom
      name="source"
      render={({ field: { ref, value, onChange }, fieldState: { error: fieldError } }) => (
        <div className="flex flex-col gap-2" ref={ref}>
          <span className="text-ui-fg text-[13px] font-semibold">Sources</span>
          <div className="flex flex-col">
            {Object.keys(sources).map((srcKey, i) => {
              const name = get(sources[srcKey], 'name', '');

              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={value === srcKey}
                  className={clsx(
                    'flex w-full items-center gap-1 overflow-hidden rounded-md border px-2 py-1 text-left not-first:mt-2',
                    value === srcKey
                      ? 'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-400/15'
                      : 'border-ui-line hover:bg-ui-hover'
                  )}
                  title={name}
                  onClick={() => onChange(srcKey)}
                >
                  <i className="fa-solid fa-database text-ui-fg-subtle text-xs" />
                  <span className="text-ui-fg min-w-0 grow truncate px-1 text-xs">{name}</span>
                  {value === srcKey && <i className="fa-solid fa-check text-primary-text text-xs" />}
                </button>
              );
            })}
          </div>
          {fieldError && <ErrorMessage message={fieldError.message} error={!!fieldError.message} />}
        </div>
      )}
    />
  );
};

export default StepSource;
