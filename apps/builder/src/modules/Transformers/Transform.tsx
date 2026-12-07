import Accordion from '@plitzi/plitzi-ui/Accordion';
import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import ContainerResizable from '@plitzi/plitzi-ui/ContainerResizable';
import { ContainerRootContext } from '@plitzi/plitzi-ui/ContainerRoot';
import { set, pick } from '@plitzi/plitzi-ui/helpers';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { useCallback, use, useEffect, useMemo, useRef, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { nodeOf } from '@plitzi/sdk-shared/helpers';
import { useNetwork } from '@plitzi/sdk-shared/hooks';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useTheme } from '@plitzi/sdk-shared/theme/react';
import Notice from '@pmodules/App/components/Notice';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { AUTO_PROVIDER, editorModeOf, previewOf } from './helpers';
import TransformActions from './TransformActions';
import TransformLayout from './TransformLayout';
import TransformPreview from './TransformPreview';
import TransformReport from './TransformReport';

import type { ImportAnswer, ImportProviderOption, ImportResult } from './helpers';
import type { ResizeHandle } from '@plitzi/plitzi-ui/ContainerResizable';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { ClipboardEvent } from 'react';

const Transform = () => {
  const { resolvedTheme } = useTheme();
  const editorRef = useRef<HTMLElement | null>(null);
  const { server, webKey } = useBuilderNetwork();
  const { addToast } = useToast();
  const {
    builderHandler,
    baseContext: { baseElementId }
  } = use(BuilderContext);
  const [[styleMode, elementSelected, fonts = []]] = useBuilderStore(['style.mode', 'elementSelected', 'style.fonts']);
  const { rootRef } = use(ContainerRootContext);
  const [provider, setProvider] = useState(AUTO_PROVIDER);
  const [providers, setProviders] = useState<ImportProviderOption[]>([]);
  const [result, setResult] = useState<ImportResult | undefined>(undefined);
  const [isEditorVisible, setEditorVisible] = useState(true);
  const [layoutMode, setLayoutMode] = useState<'horizontal' | 'vertical'>('horizontal');
  const { networkQuery, networkLoading } = useNetwork({ initLoading: false, server, webKey });
  const [preview, setPreview] = useState(EMPTY_SCHEMA);
  const [content, setContent] = useState<string>('');
  const [customCss, setCustomCss] = useState<string>('');
  const [hideAlert, setHideAlert] = useState(false);

  // The formats the server reads: its list, so a provider it adds is offered here with no change to the builder.
  useEffect(() => {
    void networkQuery<{ providers?: ImportProviderOption[] }>('/utils/import/providers').then(answer =>
      setProviders(answer?.providers ?? [])
    );
  }, [networkQuery]);

  const handleClickTransform = useCallback(async () => {
    const answer = await networkQuery<ImportAnswer>('/utils/import', { content, customCss, provider }, 'post');
    if (!answer || 'error' in answer) {
      addToast(answer?.error ?? 'The import could not be read.', {
        appeareance: 'warning',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    setResult(answer);
    setPreview(previewOf(answer.snippet));
    setHideAlert(false);
  }, [networkQuery, content, customCss, provider, addToast]);

  const handleClickImport = useCallback(() => {
    if (!elementSelected) {
      addToast('Select the element to import into first', {
        appeareance: 'info',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    const snippet = result?.snippet;
    const rootId = snippet?.definition.baseElementId;
    // A copy: inserting re-roots it under the selected element, and the preview keeps the snippet as it came.
    const elements = snippet ? structuredClone(snippet.schema.flat) : undefined;
    const baseElement = rootId ? elements?.[rootId] : undefined;
    if (!snippet || !rootId || !baseElement || !elements) {
      addToast('Nothing to import: the result is empty or incomplete', {
        appeareance: 'info',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    set(baseElement, 'definition.rootId', baseElementId);
    Object.values(elements).forEach(element => {
      set(elements, `${element.id}.definition.rootId`, baseElementId);
    });

    set(baseElement, 'definition.parentId', elementSelected);

    builderHandler(
      'schemaAddSnippet',
      elementSelected,
      pick(baseElement, ['id', 'definition', 'attributes']),
      'inside',
      elements,
      { platform: snippet.style.platform, variables: snippet.style.variables },
      snippet.schema.variables
    );

    // The families its style names that the space does not load yet, declared as the Fonts panel declares them.
    const declared = new Set(fonts.map(font => font.family.toLowerCase()));
    result.fonts
      .filter(font => !declared.has(font.family.toLowerCase()))
      .forEach(font => builderHandler('styleAddFont', font));
  }, [elementSelected, result, fonts, baseElementId, builderHandler, addToast]);

  const handleChangeContent = useCallback((value: string) => setContent(value), [setContent]);

  const handleChangeCustomStyle = useCallback((value: string) => setCustomCss(value), [setCustomCss]);

  const handlePaste = useCallback((e: ClipboardEvent<HTMLDivElement>) => {
    if (!editorRef.current || !editorRef.current.contains(nodeOf(e.target))) {
      return;
    }

    const { clipboardData } = e;
    if (clipboardData.types.includes('application/json')) {
      setContent(clipboardData.getData('application/json'));
    }
  }, []);

  const handleClickCloseAlert = useCallback(() => setHideAlert(true), []);

  const resizeHandles = useMemo<ResizeHandle[]>(() => {
    if (layoutMode === 'horizontal') {
      return ['w'];
    }

    return ['n'];
  }, [layoutMode]);

  const handleChangeProvider = useCallback((option?: Exclude<Option, OptionGroup>) => {
    setProvider(typeof option?.value === 'string' ? option.value : AUTO_PROVIDER);
    setPreview(EMPTY_SCHEMA);
    setResult(undefined);
  }, []);

  const handleChangeLayoutMode = useCallback(
    (option?: Exclude<Option, OptionGroup>) => setLayoutMode((option?.value ?? 'horizontal') as typeof layoutMode),
    [setLayoutMode]
  );

  const handleClickEditorVisible = useCallback(() => setEditorVisible(!isEditorVisible), [isEditorVisible]);

  const handleClickEraser = useCallback(() => {
    setContent('');
    setPreview(EMPTY_SCHEMA);
    setResult(undefined);
  }, []);

  const cmMode = useMemo(() => editorModeOf(provider, content), [provider, content]);

  const warning = styleMode !== preview.style.mode && !!preview.definition.rootId;

  const editorTitle = useMemo(
    () => providers.find(each => each.id === (result?.provider ?? provider))?.label ?? 'What to import',
    [providers, provider, result]
  );

  return (
    <div className="flex h-full flex-col">
      <div className={clsx('flex h-full overflow-y-auto', { 'flex-col': layoutMode === 'vertical' })}>
        <div className="relative flex grow basis-0 flex-col overflow-y-auto">
          <TransformPreview preview={preview} previewMode />
          {result && <TransformReport dropped={result.dropped} warnings={result.warnings} />}
          {warning && !hideAlert && (
            <div className="absolute right-1 bottom-1 left-1">
              <Notice tone="caution" onClose={handleClickCloseAlert}>
                <p>
                  The import is written desktop-first and this space is {styleMode}: its breakpoints may read
                  differently here.
                </p>
              </Notice>
            </div>
          )}
        </div>
        {isEditorVisible && (
          <div
            className={clsx('bg-ui-panel flex', {
              'h-full': layoutMode === 'horizontal',
              'w-full': layoutMode === 'vertical'
            })}
          >
            <ContainerResizable
              className="grow"
              autoGrow={false}
              minConstraintsX={layoutMode === 'horizontal' ? 200 : 100}
              minConstraintsY={layoutMode === 'horizontal' ? 100 : 200}
              maxConstraintsX={layoutMode === 'horizontal' ? 1200 : Infinity}
              maxConstraintsY={layoutMode === 'horizontal' ? Infinity : 800}
              width={layoutMode === 'horizontal' ? 200 : Infinity}
              height={layoutMode === 'horizontal' ? Infinity : 200}
              resizeHandles={resizeHandles}
              parentRef={rootRef}
              axis={layoutMode === 'horizontal' ? 'x' : 'y'}
            >
              <div
                className={clsx('relative flex grow flex-col', { 'flex-col': layoutMode === 'horizontal' })}
                onPaste={handlePaste}
              >
                <Accordion grow multi size="xs" gap={0}>
                  <Accordion.Item className={{ itemDivider: 'translate-y-0' }}>
                    <Accordion.Item.Header title={editorTitle} />
                    <Accordion.Item.Content className="p-0">
                      <CodeMirror
                        size="xs"
                        ref={editorRef}
                        className={clsx('grow', {
                          'h-full': layoutMode === 'horizontal',
                          'w-full': layoutMode === 'vertical'
                        })}
                        value={content}
                        theme={resolvedTheme}
                        mode={cmMode}
                        lineWrapping
                        onChange={handleChangeContent}
                      />
                    </Accordion.Item.Content>
                  </Accordion.Item>
                  <Accordion.Item>
                    <Accordion.Item.Header title="Custom Styles" />
                    <Accordion.Item.Content className="p-0">
                      <CodeMirror
                        size="xs"
                        ref={editorRef}
                        mode="css"
                        className={clsx('grow', {
                          'h-full': layoutMode === 'horizontal',
                          'w-full': layoutMode === 'vertical'
                        })}
                        value={customCss}
                        theme={resolvedTheme}
                        lineWrapping
                        onChange={handleChangeCustomStyle}
                      />
                    </Accordion.Item.Content>
                  </Accordion.Item>
                </Accordion>
              </div>
            </ContainerResizable>
          </div>
        )}
      </div>
      <div className="border-ui-line-strong flex items-center justify-between gap-3 border-t p-2">
        <TransformLayout
          layoutMode={layoutMode}
          onLayoutModeChange={handleChangeLayoutMode}
          isEditorVisible={isEditorVisible}
          onClickEditorVisible={handleClickEditorVisible}
        />
        <TransformActions
          provider={provider}
          providers={providers}
          loading={networkLoading}
          compileDisabled={content === '' || networkLoading}
          disabled={networkLoading || !preview.definition.rootId}
          warning={warning}
          onChangeProvider={handleChangeProvider}
          onClickEraser={handleClickEraser}
          onTransform={handleClickTransform}
          onImport={handleClickImport}
        />
      </div>
    </div>
  );
};

export default Transform;
