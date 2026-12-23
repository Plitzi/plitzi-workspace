import { describe, expect, it } from 'vitest';

import { failureOf } from './failure';

const named = (name: string, more: Record<string, unknown> = {}): Error =>
  Object.assign(new Error('10.0.0.7:3306 said no'), { name, ...more });

describe('failureOf', () => {
  it('says a store out of reach passes, whichever driver says so, and never where it is', () => {
    const away = [
      named('Error', { code: 'ECONNREFUSED' }),
      named('PrismaClientKnownRequestError', { code: 'P2024' }),
      named('MongoServerSelectionError'),
      new Error('The page was not drawn', { cause: named('MongoNetworkError') })
    ].map(failureOf);

    for (const failure of away) {
      expect(failure).toMatchObject({ status: 503, code: 'UNAVAILABLE', retryAfter: 5 });
      expect(failure.message).not.toContain('10.0.0.7');
      expect(failure.reference).toBeUndefined();
    }
  });

  it('tells one made twice, one gone and one no column takes apart', () => {
    expect(failureOf(named('PrismaClientKnownRequestError', { code: 'P2002' })).status).toBe(409);
    expect(failureOf(named('MongoServerError', { code: 11000 })).status).toBe(409);
    expect(failureOf(named('PrismaClientKnownRequestError', { code: 'P2025' })).status).toBe(404);
    expect(failureOf(named('PrismaClientValidationError')).status).toBe(400);
  });

  it('answers a refusal in its own words, code and status', () => {
    const refused = Object.assign(new Error('The space is busy'), {
      extensions: { code: 'DOCUMENT_BUSY', http: { status: 409 } }
    });

    expect(failureOf(refused)).toEqual({ status: 409, code: 'DOCUMENT_BUSY', message: 'The space is busy' });
    expect(failureOf(Object.assign(new Error('Too large'), { status: 413 }))).toMatchObject({ status: 413 });
  });

  it('keeps a defect’s own words for the log, and answers what finds them there', () => {
    const failure = failureOf(new TypeError("Cannot read properties of undefined (reading 'secret')"));

    expect(failure).toMatchObject({ status: 500, code: 'INTERNAL_SERVER_ERROR' });
    expect(failure.message).not.toContain('secret');
    expect(failure.message).toContain(failure.reference);
    expect(failureOf('thrown bare').status).toBe(500);
  });

  it('is not taken in by a cause that names itself', () => {
    const loop: { cause?: unknown } = {};
    loop.cause = loop;

    expect(failureOf(loop).status).toBe(500);
  });
});
