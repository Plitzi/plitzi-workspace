import clsx from 'clsx';
import { useMemo } from 'react';

import type { StyleThemeValue, StyleVariableValue } from '@plitzi/sdk-shared';

export type VariableValueProps = {
  className?: string;
  value?: StyleVariableValue;
  type?: string;
};

const Swatch = ({ color }: { color: string }) => (
  <div className="border-ui-line-strong min-h-4 min-w-4 rounded border" style={{ backgroundColor: color }} />
);

type Scheme = 'light' | 'dark';

/** The value each scheme shows, the `default` being whichever has none of its own; one alone where both show the same. */
const schemesOf = (value: StyleThemeValue): (readonly [Scheme | undefined, string])[] => {
  const light = value.light ?? value.default ?? '';
  const dark = value.dark ?? value.default ?? '';

  return light === dark
    ? [[undefined, light]]
    : [
        ['light', light],
        ['dark', dark]
      ];
};

const SchemeIcon = ({ scheme }: { scheme: Scheme | undefined }) =>
  scheme && (
    <i
      className={clsx('text-ui-fg-subtle text-[10px]', scheme === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon')}
      role="img"
      aria-label={scheme === 'light' ? 'Light' : 'Dark'}
    />
  );

/**
 * A variable's value as its line shows it: a colour's swatch or its text, one for each scheme where they differ, under a
 * sun and a moon — by their initials, a default and a dark were both `D`.
 */
const VariableValue = ({ type, value }: VariableValueProps) => {
  const themes = useMemo(() => (typeof value === 'object' ? schemesOf(value) : []), [value]);

  return (
    <div className="flex items-center gap-2 truncate text-xs">
      {type === 'color' &&
        themes.map(([theme, color]) => (
          <div key={theme ?? 'both'} className="flex items-center gap-1" title={color}>
            <SchemeIcon scheme={theme} />
            <Swatch color={color} />
          </div>
        ))}
      {type === 'color' && typeof value === 'string' && (
        <div className="flex min-w-0 items-center gap-1" title={value}>
          <Swatch color={value} />
          <span className="truncate">{value}</span>
        </div>
      )}
      {type === 'text' &&
        themes.map(([theme, text]) => (
          <div key={theme ?? 'both'} className="flex min-w-0 items-center gap-1" title={text}>
            <SchemeIcon scheme={theme} />
            <span className="truncate">{text}</span>
          </div>
        ))}
      {type === 'text' && (typeof value === 'string' || typeof value === 'number') && (
        <div className="truncate" title={value}>
          {value}
        </div>
      )}
    </div>
  );
};

export default VariableValue;
