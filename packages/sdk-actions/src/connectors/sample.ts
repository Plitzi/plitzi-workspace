import { cappedResponse } from '@plitzi/sdk-kernel/outbound';
import { DEFAULT_READ_ENDPOINT } from '@plitzi/sdk-shared/connectors';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { ConnectorAnswerError, fetchConnectorRecords } from './engine';

import type { FetchConnectorOptions } from './engine';
import type { ConnectorRecord } from './types';
import type { ConnectorSample, ConnectorSampleField } from '@plitzi/sdk-shared';

/** A CMS leaves an empty field out of a record: a few of them show the ones a single one would not. */
const SAMPLE_RECORDS = 10;
const SAMPLE_TIMEOUT_MS = 10_000;
const SAMPLE_MAX_BYTES = 2 * 1024 * 1024;
const SAMPLE_TEXT = 80;

const IMAGE = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i;
const VIDEO = /\.(?:m4v|mov|mp4|webm)(?:[?#]|$)/i;
const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}|$)/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADDRESS = /^(?:https?:\/\/|\/)\S+$/i;
const MARKUP = /<\/?[a-z][^>]*>/i;

const typeOfText = (value: string): ConnectorSampleField['type'] => {
  if (ADDRESS.test(value)) {
    return IMAGE.test(value) ? 'image' : VIDEO.test(value) ? 'video' : 'link';
  }

  if (EMAIL.test(value)) {
    return 'email';
  }

  if (DATE.test(value)) {
    return 'date';
  }

  return MARKUP.test(value) ? 'richText' : 'text';
};

/** A picture is its address, or an object that holds it: `{ url: '/uploads/cover.jpg', … }`. */
const isPicture = (value: unknown): boolean => {
  const address = isRecord(value) ? value.url : value;

  return typeof address === 'string' && typeOfText(address) === 'image';
};

const typeOf = (value: unknown): ConnectorSampleField['type'] => {
  if (typeof value === 'number') {
    return 'number';
  }

  if (typeof value === 'boolean') {
    return 'switch';
  }

  if (typeof value === 'string') {
    return typeOfText(value);
  }

  if (Array.isArray(value)) {
    return value.length > 0 && value.every(isPicture) ? 'multiImage' : 'text';
  }

  return isPicture(value) ? 'image' : 'text';
};

const isMissing = (value: unknown): boolean => value === null || value === undefined || value === '';

const shown = (value: unknown): string => {
  if (isMissing(value)) {
    return '';
  }

  const text = typeof value === 'string' ? value : JSON.stringify(value);

  return text.length > SAMPLE_TEXT ? `${text.slice(0, SAMPLE_TEXT)}…` : text;
};

/** The fields of a few records, in the order they come, each told by its first value that is one. */
const fieldsOf = (records: readonly ConnectorRecord[]): ConnectorSampleField[] => {
  const values = new Map<string, unknown>();
  for (const [name, value] of records.flatMap(record => Object.entries(record.values))) {
    if (!values.has(name) || isMissing(values.get(name))) {
      values.set(name, value);
    }
  }

  return [...values].map(([name, value]) => ({ name, type: typeOf(value), sample: shown(value) }));
};

const problemOf = (failure: unknown): string => {
  if (failure instanceof ConnectorAnswerError) {
    const { status, path } = failure;
    const fix =
      status === 401 || status === 403
        ? 'Check the credential and how it is sent.'
        : status === 404
          ? 'Check the collection and the path of the endpoint.'
          : 'Try again in a moment.';

    return `The API answered ${String(status)} for ${path}. ${fix}`;
  }

  if (failure instanceof SyntaxError) {
    return 'The API did not answer with JSON. Check the API URL and the path of the endpoint.';
  }

  if (failure instanceof Error && failure.name === 'TimeoutError') {
    return `The API did not answer in ${String(SAMPLE_TIMEOUT_MS / 1000)} seconds.`;
  }

  return `The API could not be read: ${failure instanceof Error ? failure.message : String(failure)}.`;
};

export type SampleConnectorOptions = Pick<
  FetchConnectorOptions,
  'manifest' | 'endpoint' | 'credential' | 'fetchImpl' | 'outbound'
> & {
  /** The collection to read, where the endpoint's path takes one. */
  resource?: string;
};

/**
 * What the records of a connector hold, for whoever is choosing which fields leave the server (`fields`): read off a few
 * of them as a page would read them, `fields` aside. It never throws — an API that did not answer is what the person
 * setting it up came to find out, so it is said (`problem`).
 */
export const sampleConnector = async ({
  manifest,
  endpoint = DEFAULT_READ_ENDPOINT,
  credential,
  resource,
  fetchImpl = fetch,
  outbound
}: SampleConnectorOptions): Promise<ConnectorSample> => {
  if (!Object.hasOwn(manifest.endpoints.read, endpoint)) {
    return { fields: [], problem: `This connector has no read endpoint named "${endpoint}".` };
  }

  const signal = AbortSignal.timeout(SAMPLE_TIMEOUT_MS);
  try {
    const { records } = await fetchConnectorRecords({
      manifest,
      endpoint,
      credential,
      query: { resource, limit: SAMPLE_RECORDS },
      fetchImpl: async (input, init) =>
        cappedResponse(await fetchImpl(input, { ...init, signal }), SAMPLE_MAX_BYTES, message => new Error(message)),
      outbound
    });
    const fields = fieldsOf(records);

    return fields.length > 0
      ? { fields }
      : {
          fields,
          problem:
            records.length > 0
              ? 'Its records hold no field. Check where the fields of each record are, in the endpoint.'
              : 'It answered no record. Check the collection, and where the list of records is, in the endpoint.'
        };
  } catch (failure) {
    return { fields: [], problem: problemOf(failure) };
  }
};
