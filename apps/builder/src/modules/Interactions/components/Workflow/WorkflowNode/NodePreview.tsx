import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import ContainerCollapsable from '@plitzi/plitzi-ui/ContainerCollapsable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTheme } from '@plitzi/sdk-shared/theme/react';

export type NodePreviewProps = {
  preview?: Record<string, unknown>;
  defaultPreview?: Record<string, unknown>;
  onChange?: (data: Record<string, unknown>) => void;
  onClickOpen?: () => void;
};

const NodePreview = ({ preview, defaultPreview, onChange }: NodePreviewProps) => {
  const { resolvedTheme } = useTheme();
  const previewStr = useMemo(() => JSON.stringify(preview, null, 2), [preview]);
  const defaultPreviewStr = useMemo(() => JSON.stringify(defaultPreview, null, 2), [defaultPreview]);
  const [previewState, setPreviewState] = useState(previewStr);
  const [error, setError] = useState('');

  const handleChange = useCallback(
    (data: string) => {
      try {
        const dataParsed = JSON.parse(data) as unknown;
        if (previewStr !== data) {
          onChange?.({ preview: dataParsed });
        }

        setError('');
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setPreviewState(data);
      }
    },
    [previewStr, onChange]
  );

  const initRef = useRef(false);
  useEffect(() => {
    if (!initRef.current) {
      initRef.current = true;
      if ((!preview || Object.keys(preview).length === 0) && defaultPreview && Object.keys(defaultPreview).length > 0) {
        onChange?.({ preview: defaultPreview });
      }

      return;
    }

    if (previewStr !== defaultPreviewStr) {
      onChange?.({ preview: defaultPreview });
    }
    // On the default changing alone: the preview a person typed is theirs until the step's default changes under it,
    // and with the preview as a dependency every key they pressed would reset it to the default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultPreview]);

  useEffect(() => {
    if (previewStr !== previewState) {
      setPreviewState(previewStr);
    }
    // The text being edited follows the stored preview when that changes from outside, not on every key of its own:
    // with `previewState` as a dependency a half-typed JSON would be put back to the last one stored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewStr]);

  const isCollapsed = useMemo(
    () => !preview || Object.keys(preview).length === 0 || previewStr === defaultPreviewStr,
    [defaultPreviewStr, preview, previewStr]
  );

  return (
    <div className="border-ui-line flex flex-col items-center border-t px-3 py-2">
      <ContainerCollapsable className="flex w-full justify-center" collapsed={isCollapsed}>
        <ContainerCollapsable.Header title="Sample result" placement="right" />
        <ContainerCollapsable.Content>
          <CodeMirror
            size="xs"
            className="min-h-20 pt-2"
            value={previewState}
            theme={resolvedTheme}
            mode="json"
            lineWrapping
            onChange={handleChange}
          />
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </ContainerCollapsable.Content>
      </ContainerCollapsable>
    </div>
  );
};

export default NodePreview;
