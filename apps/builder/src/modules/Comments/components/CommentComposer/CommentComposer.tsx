import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useEffect, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';

import CommentsContext from '../../CommentsContext';
import { elementOf } from '../../helpers';
import MentionTextArea from '../MentionTextArea';
import PlanNotice from '../PlanNotice';

export type CommentComposerProps = {
  /** Folds it away, once the comment is sent or when the reader gives up — none where it is always open (a popover). */
  onClose?: () => void;
  /** Without a frame of its own: inside one already (the canvas's popover), a second border read as a double line. */
  bare?: boolean;
};

/**
 * Where a person writes a new comment: on the element selected on the canvas, as the canvas shows it now — its
 * breakpoint and theme kept with the thread, so opening it shows the element that way again. With none selected, it
 * says how to pick one, and turns into the field once one is.
 */
const CommentComposer = ({ onClose, bare = false }: CommentComposerProps) => {
  const [[elementSelected, flat, components]] = useBuilderStore([
    'elementSelected',
    'schema.flat',
    'schema.components'
  ]);
  const { displayMode } = use(AppContext);
  const { resolvedTheme } = useTheme(SPACE_THEME_AREA);
  const { open, writable, plan } = use(CommentsContext);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const element = elementSelected ? elementOf({ flat, components }, elementSelected) : undefined;
  const elementId = element?.id;
  const section = useRef<HTMLElement>(null);

  // Written as soon as the element is chosen: the click left the keyboard on the canvas, whose shortcuts took the words.
  useEffect(() => {
    if (elementId) {
      section.current?.querySelector('textarea')?.focus();
    }
  }, [elementId]);

  const handleChange = useCallback((value: string) => setBody(value), []);

  const handleSend = useCallback(async () => {
    if (!element || !body.trim()) {
      return;
    }

    setSending(true);
    const sent = await open(element.id, { breakpoint: displayMode, theme: resolvedTheme }, body);
    setSending(false);
    if (sent) {
      setBody('');
      onClose?.();
    }
  }, [body, displayMode, element, onClose, open, resolvedTheme]);

  if (!writable && plan) {
    return <PlanNotice what="Comments" tool={plan.comments} workspacePlan="Team" />;
  }

  return (
    <section
      ref={section}
      className={clsx('flex flex-col gap-2', { 'border-ui-line-strong bg-ui-panel rounded-lg border p-3': !bare })}
      aria-label="New comment"
    >
      {!element && (
        <span className="flex items-start gap-2.5">
          <i className="fa-solid fa-arrow-pointer text-primary-500 mt-0.5 text-sm" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span className="text-ui-fg text-xs font-medium">Choose what to comment on</span>
            <span className="text-ui-fg-muted text-[11px]">
              Select an element on the canvas or in Layers. Your comment will be pinned to it as it looks now.
            </span>
          </span>
        </span>
      )}
      {element && (
        <>
          <label htmlFor="comment-new" className="text-ui-fg-muted flex items-center gap-1.5 text-xs">
            <i className="fa-solid fa-crosshairs text-[10px]" aria-hidden />
            Comment on <span className="text-ui-fg font-medium">“{element.definition.label || element.id}”</span>
          </label>
          <MentionTextArea
            id="comment-new"
            rows={3}
            placeholder="What should change, and why? Type @ to mention someone"
            value={body}
            onChange={handleChange}
          />
        </>
      )}
      <span className="flex items-center justify-end gap-1">
        {onClose && (
          <Button size="xs" intent="secondary" onClick={onClose}>
            Cancel
          </Button>
        )}
        {element && (
          <Button size="xs" disabled={sending || !body.trim()} onClick={handleSend}>
            Comment
          </Button>
        )}
      </span>
    </section>
  );
};

export default CommentComposer;
