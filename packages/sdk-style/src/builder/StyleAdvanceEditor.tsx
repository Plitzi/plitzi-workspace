import Button from '@plitzi/plitzi-ui/Button';
import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import { get, debounce } from '@plitzi/plitzi-ui/helpers';
import { useCallback, useEffect, useMemo, useRef, useState, use } from 'react';

import { useNetwork } from '@plitzi/sdk-shared/hooks';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { splitNotificationsCss, withNotificationsCss } from '@plitzi/sdk-shared/style';
import { useTheme } from '@plitzi/sdk-shared/theme/react';

import type { AutoComplete } from '@plitzi/plitzi-ui/CodeMirror';

const StyleAdvanceEditor = () => {
  const { resolvedTheme } = useTheme();
  const [[customCssProp = '', styleVariables = undefined]] = useCommonStore([
    'schema.settings.customCss',
    'style.variables'
  ]);
  const { schemaUpdateSettings } = use(SchemaContext);
  // The notifications' look is written into the same string as a rule of its own, and edited in the space's settings:
  // this editor shows the space's own CSS without it, and keeps it when that CSS is saved.
  const stored = useMemo(
    () => splitNotificationsCss(typeof customCssProp === 'string' ? customCssProp : ''),
    [customCssProp]
  );
  // What is being written, until the space holds it. Without one the editor shows the space's CSS as it changes — by
  // somebody else, an undo, the Keyframes panel: kept as it opened, the next key saved the old text over theirs.
  const [draft, setDraft] = useState<{ css: string; savedOver?: string } | undefined>(undefined);
  if (draft?.savedOver !== undefined && draft.savedOver !== stored.customCss) {
    setDraft(undefined);
  }

  const customCss = draft?.css ?? stored.customCss;
  const storedCss = useRef(stored.customCss);
  useEffect(() => {
    storedCss.current = stored.customCss;
  }, [stored.customCss]);

  const schemaUpdateSettingsDebounce = useMemo(
    () =>
      schemaUpdateSettings &&
      debounce((css: string) => {
        setDraft(written => written && { ...written, savedOver: storedCss.current });
        schemaUpdateSettings(css, 'customCss');
      }, 500),
    [schemaUpdateSettings]
  );
  const { server, webKey } = use(NetworkContext);
  const { networkQuery, networkLoading } = useNetwork({ initLoading: false, server, webKey });

  const save = useCallback(
    (own: string) => {
      setDraft({ css: own });
      schemaUpdateSettingsDebounce?.(withNotificationsCss(own, stored.notifications));
    },
    [schemaUpdateSettingsDebounce, stored.notifications]
  );

  const handleChange = useCallback((value: string | number | boolean) => save(String(value)), [save]);

  const handleFormat = useCallback(async () => {
    const response = await networkQuery<{ data: string }>(
      '/utils/prettier-parser',
      { data: customCss, parser: 'css' },
      'post'
    );
    if (!response || !response.data) {
      return;
    }

    const customCssPretty = get(response, 'data', customCss);
    if (customCssPretty !== customCss) {
      save(customCssPretty);
    }
  }, [networkQuery, customCss, save]);

  const variables = useMemo<AutoComplete[]>(() => {
    if (!styleVariables) {
      return [];
    }

    return Object.values(styleVariables)
      .flatMap(variableGroup => Object.keys(variableGroup))
      .map(variable => ({ type: 'css-token', value: variable }));
  }, [styleVariables]);

  return (
    <div className="flex h-full w-full flex-col gap-2 p-2">
      <div className="flex flex-col items-end gap-2">
        <p className="text-ui-fg-muted self-stretch text-xs leading-relaxed">
          CSS of your own for the whole space, past what the style inspector writes.{' '}
          <span className="text-ui-fg font-medium">Ctrl + Space</span> completes a token.{' '}
          <a
            href="https://developer.mozilla.org/docs/Web/CSS"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-text underline"
          >
            About CSS
          </a>
        </p>
        <Button size="xs" intent="secondary" iconPlacement="before" disabled={networkLoading} onClick={handleFormat}>
          <Button.Icon icon="fa-solid fa-wand-magic-sparkles" />
          Format
        </Button>
      </div>
      <CodeMirror
        className="border-ui-line-strong min-h-0 grow overflow-hidden rounded-md border"
        value={customCss}
        autoComplete={variables}
        theme={resolvedTheme}
        size="xs"
        lineWrapping
        onChange={handleChange}
      />
    </div>
  );
};

export default StyleAdvanceEditor;
