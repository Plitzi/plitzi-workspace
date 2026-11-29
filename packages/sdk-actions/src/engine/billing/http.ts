import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { ProviderAnswer } from './types';

/** Asks a provider, and reads its answer as JSON — an empty or unreadable one as nothing. */
export const ask = async (fetcher: typeof fetch, url: string, init: RequestInit): Promise<ProviderAnswer> => {
  const response = await fetcher(url, init);
  const text = await response.text();
  let data: unknown = undefined;
  if (text !== '') {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = text;
    }
  }

  return { ok: response.ok, status: response.status, data };
};

/** A refusal in the provider's own words, where it wrote them. */
export const refusalOf = (provider: string, what: string, answer: ProviderAnswer): Error => {
  const { data } = answer;
  const said =
    isRecord(data) && isRecord(data.error) && typeof data.error.message === 'string'
      ? data.error.message
      : isRecord(data) && isRecord(data.error) && typeof data.error.detail === 'string'
        ? data.error.detail
        : isRecord(data) && typeof data.message === 'string'
          ? data.message
          : typeof data === 'string' && data !== ''
            ? data.slice(0, 200)
            : `HTTP ${String(answer.status)}`;

  return new Error(`${provider} refused ${what}: ${said}`);
};

/** A field of an answer, when it is text. */
export const textAt = (value: unknown, key: string): string | undefined =>
  isRecord(value) && typeof value[key] === 'string' && value[key] !== '' ? value[key] : undefined;

/** A record of an answer, when it is one. */
export const recordAt = (value: unknown, key: string): Record<string, unknown> | undefined =>
  isRecord(value) && isRecord(value[key]) ? value[key] : undefined;

/** An ISO time a provider wrote, as unix seconds. */
export const unixOf = (iso: unknown): number | undefined => {
  if (typeof iso !== 'string') {
    return undefined;
  }

  const at = Date.parse(iso);

  return Number.isNaN(at) ? undefined : Math.floor(at / 1000);
};

/** The first value of a query parameter, as a page read it. */
export const queryValue = (query: Readonly<Record<string, unknown>>, key: string): string | undefined => {
  const value = query[key];
  const first = Array.isArray(value) ? (value as unknown[])[0] : value;

  return typeof first === 'string' && first.trim() !== '' ? first.trim() : undefined;
};

/** `returnTo` with a parameter added, its own query kept. */
export const withParam = (address: string, key: string, value: string): string =>
  `${address}${address.includes('?') ? '&' : '?'}${key}=${value}`;
