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

/**
 * A variable's value as its line shows it: a colour's swatch — one per theme when it has them, the default first, or one
 * for a colour said once for every theme (`"#ff3b7f"`, as an agent or an import writes it) — or its text, one per theme
 * too: a shadow deeper in the dark, a block shown in one scheme only, kept so by the space and drawn here so.
 */
const VariableValue = ({ type, value }: VariableValueProps) => {
  const themes = useMemo(
    () =>
      typeof value === 'object'
        ? Object.keys(value)
            .sort(a => (a === 'default' ? -1 : 1))
            .map(key => [key, value[key as keyof StyleThemeValue] ?? ''] as const)
        : [],
    [value]
  );

  return (
    <div className="flex items-center gap-2 truncate text-xs">
      {type === 'color' &&
        themes.map(([theme, color]) => (
          <div key={theme} className="flex items-center gap-1 capitalize" title={`${theme}: ${color}`}>
            {theme[0]}:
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
          <div key={theme} className="flex min-w-0 items-center gap-1" title={`${theme}: ${text}`}>
            <span className="capitalize">{theme[0]}:</span>
            <span className="truncate">{text}</span>
          </div>
        ))}
      {type === 'text' && (typeof value === 'string' || typeof value === 'number') && (
        <div className="truncate" title={String(value)}>
          {value}
        </div>
      )}
    </div>
  );
};

export default VariableValue;
