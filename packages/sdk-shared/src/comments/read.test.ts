import { describe, expect, it } from 'vitest';

import { readCommentBody, readCommentContext } from './read';
import { COMMENT_BODY_MAX } from './types';

describe('readCommentBody', () => {
  it('keeps a message trimmed, and refuses an empty one or one longer than a thread keeps', () => {
    expect(readCommentBody('  Make the title bigger  ')).toEqual({ ok: true, value: 'Make the title bigger' });
    expect(readCommentBody('   ')).toEqual({ ok: false, error: 'body is the message: write what you want to say.' });
    expect(readCommentBody(7)).toMatchObject({ ok: false });
    expect(readCommentBody('x'.repeat(COMMENT_BODY_MAX + 1))).toEqual({
      ok: false,
      error: `body is ${String(COMMENT_BODY_MAX + 1)} characters: a message keeps ${String(COMMENT_BODY_MAX)} at most.`
    });
  });
});

describe('readCommentContext', () => {
  it('keeps where the element was seen, and leaves out what was not said', () => {
    expect(readCommentContext({ breakpoint: 'mobile', state: 'hover', theme: 'dark' })).toEqual({
      ok: true,
      value: { breakpoint: 'mobile', state: 'hover', theme: 'dark' }
    });
    expect(readCommentContext({ breakpoint: 'desktop', state: null })).toEqual({
      ok: true,
      value: { breakpoint: 'desktop' }
    });
  });

  it('says every field that is wrong, with what to write', () => {
    const read = readCommentContext({ breakpoint: 'watch', state: 'wiggle', theme: 'sepia' });

    expect(read.ok).toBe(false);
    expect(!read.ok && read.error).toContain('context.breakpoint is one of desktop, tablet, mobile.');
    expect(!read.ok && read.error).toContain('context.state is one of');
    expect(!read.ok && read.error).toContain('context.theme is light or dark, or left out.');
    expect(readCommentContext('desktop')).toMatchObject({ ok: false });
  });
});

describe('isCommentThread', () => {
  it('takes a thread the platform answers, and nothing else', async () => {
    const { isCommentThread } = await import('./guard');
    const thread = {
      id: 't1',
      elementId: 'hero',
      pageId: 'home',
      context: { breakpoint: 'desktop' },
      status: 'open',
      visibility: 'team',
      messages: [{ id: 'm1', author: { userId: 1, name: 'ana' }, at: 1, body: 'Hi' }],
      createdAt: 1,
      updatedAt: 1
    };

    expect(isCommentThread(thread)).toBe(true);
    expect(isCommentThread({ ...thread, status: 'closed' })).toBe(false);
    expect(isCommentThread({ ...thread, messages: [{ body: 1 }] })).toBe(false);
    expect(isCommentThread({ error: 'Not found' })).toBe(false);
  });
});

describe('a review link', () => {
  it('reads its token off a page’s address, and a guest’s name as they gave it', async () => {
    const { readGuestName, reviewTokenOf } = await import('./review');

    expect(reviewTokenOf('?plitzi-review=abc&x=1')).toBe('abc');
    expect(reviewTokenOf('?plitzi-review=')).toBeUndefined();
    expect(reviewTokenOf('')).toBeUndefined();
    expect(readGuestName('  Ana   López ')).toEqual({ ok: true, value: 'Ana López' });
    expect(readGuestName('')).toMatchObject({ ok: false });
    expect(readGuestName('x'.repeat(61))).toMatchObject({ ok: false });
  });
});

describe('isReviewThread', () => {
  it('knows a thread as a guest reads it, and nothing else', async () => {
    const { isReviewThread } = await import('./guard');
    const thread = {
      id: 't',
      elementId: 'hero',
      pageId: 'home',
      status: 'open',
      createdAt: 1,
      messages: [{ id: 'm', author: 'Ana', body: 'Hi', at: 1 }]
    };

    expect(isReviewThread(thread)).toBe(true);
    expect(isReviewThread({ ...thread, status: 'in-progress' })).toBe(false);
    expect(isReviewThread({ ...thread, messages: [{ id: 'm', author: { name: 'Ana' }, body: 'Hi', at: 1 }] })).toBe(
      false
    );
  });
});
