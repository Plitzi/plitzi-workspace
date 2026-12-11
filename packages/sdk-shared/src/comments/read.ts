import { COMMENT_BODY_MAX, isCommentState } from './types';
import { isRecord } from '../helpers/isRecord';
import { DISPLAY_MODES, isDisplayMode } from '../style/displayModes';
import { STYLE_STATES } from '../style/styleStates';

import type { CommentContext } from './types';

export type CommentRead<T> = { ok: true; value: T } | { ok: false; error: string };

/** A message as a person or an agent wrote it, checked: trimmed, never empty, never longer than a thread keeps. */
export const readCommentBody = (body: unknown): CommentRead<string> => {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text) {
    return { ok: false, error: 'body is the message: write what you want to say.' };
  }

  if (text.length > COMMENT_BODY_MAX) {
    return {
      ok: false,
      error: `body is ${String(text.length)} characters: a message keeps ${String(COMMENT_BODY_MAX)} at most.`
    };
  }

  return { ok: true, value: text };
};

/** Where an element was seen when it was commented on, checked field by field, each wrong one said with the fix. */
export const readCommentContext = (context: unknown): CommentRead<CommentContext> => {
  if (!isRecord(context)) {
    return {
      ok: false,
      error: `context is { breakpoint, state?, theme? }: breakpoint one of ${DISPLAY_MODES.join(', ')}.`
    };
  }

  const { breakpoint, state, theme } = context;
  const errors: string[] = [];
  if (typeof breakpoint !== 'string' || !isDisplayMode(breakpoint)) {
    errors.push(`context.breakpoint is one of ${DISPLAY_MODES.join(', ')}.`);
  }

  if (state !== undefined && state !== null && !isCommentState(state)) {
    errors.push(`context.state is one of ${STYLE_STATES.join(', ')}, or left out for the element at rest.`);
  }

  if (theme !== undefined && theme !== null && theme !== 'light' && theme !== 'dark') {
    errors.push('context.theme is light or dark, or left out.');
  }

  if (errors.length > 0 || typeof breakpoint !== 'string' || !isDisplayMode(breakpoint)) {
    return { ok: false, error: errors.join(' ') };
  }

  return {
    ok: true,
    value: {
      breakpoint,
      ...(isCommentState(state) ? { state } : {}),
      ...(theme === 'light' || theme === 'dark' ? { theme } : {})
    }
  };
};
