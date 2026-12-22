import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import Notice from '@pmodules/App/components/Notice';
import CommentsContext from '@pmodules/Comments/CommentsContext';

import { changeRequestBody } from '../../helpers';
import useDesignSystem from '../../useDesignSystem';

export type LockNoticeProps = { what: string };

/**
 * Said where the design system is edited, while it is locked and the reader may not change it: they use it, and ask
 * for a change — a comment on the element selected (or the page), naming who may make it.
 */
const LockNotice = ({ what }: LockNoticeProps) => {
  const { state, held } = useDesignSystem();
  const [[elementSelected, currentPageId]] = useBuilderStore(['elementSelected', 'navigation.currentPageId']);
  const { displayMode } = use(AppContext);
  const { resolvedTheme } = useTheme(SPACE_THEME_AREA);
  const { open } = use(CommentsContext);
  const [asking, setAsking] = useState(false);
  const [body, setBody] = useState('');
  const [sent, setSent] = useState(false);

  const handleAsk = useCallback(() => setAsking(true), []);

  const handleBody = useCallback((value: string) => setBody(value), []);

  const handleSend = useCallback(async () => {
    const on = elementSelected ?? currentPageId;
    if (
      await open(
        on,
        { breakpoint: displayMode, theme: resolvedTheme },
        changeRequestBody(state?.editors ?? [], what, body)
      )
    ) {
      setSent(true);
      setAsking(false);
      setBody('');
    }
  }, [body, currentPageId, displayMode, elementSelected, open, resolvedTheme, state?.editors, what]);

  if (!held) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 p-2">
      <Notice tone="info">
        The design system is locked. You can use its {what}, but only its leads can change them.
        {sent ? ' Your request was added as a comment.' : ''}
      </Notice>
      {!asking && (
        <Button size="xs" intent="secondary" className="self-end" onClick={handleAsk}>
          Ask for a change
        </Button>
      )}
      {asking && (
        <>
          <TextArea
            size="xs"
            rows={2}
            aria-label="What should change"
            placeholder="What should change, and why?"
            value={body}
            onChange={handleBody}
          />
          <Button size="xs" className="self-end" disabled={!body.trim()} onClick={handleSend}>
            Ask
          </Button>
        </>
      )}
    </div>
  );
};

export default LockNotice;
