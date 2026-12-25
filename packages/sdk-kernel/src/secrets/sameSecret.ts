import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Whether what was presented is the secret, signature or code expected. Compared as digests of one length, so the time
 * it takes says nothing of how much of it a guess got right — nor of its length. Whoever compares what a request brought
 * with what the server keeps does it here: `===` answers sooner the sooner two values differ.
 */
export const sameSecret = (presented: string, expected: string): boolean =>
  timingSafeEqual(digest(presented), digest(expected));
