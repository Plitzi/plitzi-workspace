import { CombinedGraphQLErrors, ServerParseError } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';

import { refusalOf } from './refusalOf';

describe('why the builder could not open its space', () => {
  it('reads a session that ended, or a credential refused, as "sign in again"', () => {
    expect(refusalOf(Object.assign(new Error('Unauthorized'), { statusCode: 401 })).kind).toBe('signedOut');
    expect(refusalOf(new Error('Authentication required')).kind).toBe('signedOut');
  });

  // A tab left open across a release past what the platform still takes: a reload loads the current builder.
  it('reads a builder older than the platform takes as one to reload, before its words', () => {
    expect(
      refusalOf(Object.assign(new Error('This builder is 0.1.0, and the platform…'), { statusCode: 426 }))
    ).toMatchObject({
      kind: 'outdated',
      title: 'Plitzi was updated'
    });
  });

  it('reads a space out of reach as not one the person can open', () => {
    expect(refusalOf('Space not found').kind).toBe('notFound');
  });

  it('says why the server refused a space, in its words', () => {
    const offline = 'Plitzi took this space offline: nobody can open it or visit it.';

    expect(
      refusalOf(new CombinedGraphQLErrors({ errors: [{ message: offline, extensions: { code: 'SPACE_NOT_SERVED' } }] }))
    ).toMatchObject({
      kind: 'notFound',
      description: offline
    });
  });

  // "Unexpected token '<'" read as a token refused: signing in again went nowhere.
  it('reads a page answered in place of the API as the platform being unreachable, never as a session that ended', () => {
    const notJson = new ServerParseError(new SyntaxError('Unexpected token \'<\', "<html>" is not valid JSON'), {
      response: new Response('<html>'),
      bodyText: '<html>'
    });

    expect(refusalOf(notJson).kind).toBe('unreachable');
    expect(refusalOf(Object.assign(new Error('Bad gateway'), { statusCode: 502 })).kind).toBe('unreachable');
    expect(refusalOf(Object.assign(new Error('Malformed for InitQuery'), { statusCode: 200 })).kind).toBe(
      'unreachable'
    );
  });

  it('reads no answer at all as the platform being unreachable, and anything else with what the server said', () => {
    expect(refusalOf(new Error('Failed to fetch')).kind).toBe('unreachable');
    expect(refusalOf(new Error('boom'))).toMatchObject({ kind: 'other', description: 'The server said: boom' });
  });
});
