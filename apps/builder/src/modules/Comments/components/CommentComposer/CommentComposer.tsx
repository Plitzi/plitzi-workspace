import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';

import CommentsContext from '../../CommentsContext';
import { elementOf } from '../../helpers';
import MentionTextArea from '../MentionTextArea';
import PlanNotice from '../PlanNotice';

/**
 * Where a person writes a new comment: on the element selected on the canvas, as the canvas shows it now — its
 * breakpoint and theme kept with the thread, so opening it shows the element that way again.
 */
const CommentComposer = () => {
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
    }
  }, [body, displayMode, element, open, resolvedTheme]);

  if (!writable && plan) {
    return <PlanNotice what="Comments" tool={plan.comments} workspacePlan="Team" />;
  }

  if (!element) {
    return (
      <p className="text-ui-fg-subtle px-1 text-xs">Select an element on the canvas or in Layers to comment on it.</p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="comment-new" className="text-ui-fg-muted text-xs">
        Comment on <span className="text-ui-fg font-medium">“{element.definition.label || element.id}”</span>
      </label>
      <MentionTextArea
        id="comment-new"
        rows={2}
        placeholder="What should change, and why — @ to mention someone"
        value={body}
        onChange={handleChange}
      />
      <Button size="xs" className="self-end" disabled={sending || !body.trim()} onClick={handleSend}>
        Comment
      </Button>
    </div>
  );
};

export default CommentComposer;
