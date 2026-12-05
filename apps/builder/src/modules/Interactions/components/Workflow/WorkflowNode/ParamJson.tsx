import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import { useCallback, useRef } from 'react';

import { useTheme } from '@plitzi/sdk-shared/theme/react';

import { jsonShown } from '../helpers/jsonShown';

import type { AutoComplete } from '@plitzi/plitzi-ui/CodeMirror';

export type ParamJsonProps = {
  label: string;
  /** As stored: JSON text, a template, or — written by code — the value itself. */
  value: unknown;
  autoComplete: AutoComplete[];
  error: boolean;
  onChange: (value: string) => void;
};

/**
 * A JSON param's editor. What arrives stored (on one line, as a seed or an agent writes it) is shown indented; what the
 * person types is kept exactly as typed — never indented under the cursor — and nothing is written until they type.
 */
const ParamJson = ({ label, value, autoComplete, error, onChange }: ParamJsonProps) => {
  const { resolvedTheme } = useTheme();
  const typed = useRef<string | undefined>(undefined);
  // Nothing stored is an empty editor, not the text "undefined".
  const stored = typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value);

  const handleChange = useCallback(
    (code: string) => {
      typed.current = code;
      onChange(code);
    },
    [onChange]
  );

  return (
    <CodeMirror
      label={label}
      className="max-h-72 min-h-20 w-full"
      size="xs"
      value={stored === typed.current ? stored : jsonShown(stored)}
      theme={resolvedTheme}
      mode="json"
      autoComplete={autoComplete}
      lineWrapping
      error={error}
      onChange={handleChange}
    />
  );
};

export default ParamJson;
