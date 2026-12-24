import { templatePaths } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { PROJECT_DATA_PREFIX } from '@plitzi/sdk-shared/project/paths';

import { textOf } from './context';
import { followPath, isWrongPath, pathSteps, stoppedAt } from '../dataPath';

import type { LintContext } from './context';
import type { Element } from '@plitzi/sdk-shared';

/** What a provider publishes beside its answer: its state, which every binding may read too. */
const PUBLISHED_STATE = { isLoading: false, isEmpty: false, hasError: false, errorMessage: '', isStale: false };

const PROVIDER = 'apiContainer_';

/**
 * A provider asking for the project's own data (`/data/…`, kept where the server reads it and never serves it) from the
 * browser: it is answered nothing there, and renders its error state on every page that holds it.
 */
const lintServerDataReads = (ctx: LintContext): void => {
  for (const element of Object.values(ctx.flat)) {
    const query = textOf(element.attributes.query);
    const fed = ['connector', 'action'].some(key => textOf(element.attributes[key]) !== '');
    if (!query.startsWith(PROJECT_DATA_PREFIX) || fed || element.definition.runtime === 'server') {
      continue;
    }

    ctx.error(
      'server-data-in-browser',
      `${ctx.describe(element.id)} asks for ${query} from the browser, and the project's data (\`src/data/\`) is read by its server alone — never served, so the browser is answered nothing. Give it \`runtime: 'server'\`: the page then arrives with the data in it.`,
      element.id
    );
  }
};

/**
 * What a space's data answers a provider's `/data/<file>` query (`serverData`), from its files as they are kept: their
 * text, by path. Each is read when a page asks for it, once.
 */
export const dataFilesReader = (files: Readonly<Record<string, string>>): ((query: string) => unknown) => {
  const read = new Map<string, unknown>();

  return query => {
    const path = query.split(/[?#]/)[0].slice(PROJECT_DATA_PREFIX.length);
    if (!query.startsWith(PROJECT_DATA_PREFIX) || !Object.hasOwn(files, path)) {
      return undefined;
    }

    if (!read.has(path)) {
      let value: unknown;
      try {
        value = JSON.parse(files[path]);
      } catch {
        value = undefined;
      }

      read.set(path, value);
    }

    return read.get(path);
  };
};

/**
 * A provider reading a data file the space does not have — renamed, deleted, never written, or not JSON: it fails on
 * every visit, and its page says so as "not found", or says nothing.
 */
const lintMissingFiles = (ctx: LintContext, answerOf: (query: string) => unknown): void => {
  for (const element of Object.values(ctx.flat)) {
    const query = textOf(element.attributes.query);
    const asks =
      element.definition.type === 'apiContainer' &&
      element.definition.runtime === 'server' &&
      !['connector', 'action'].some(key => textOf(element.attributes[key]) !== '');
    if (asks && query.startsWith(PROJECT_DATA_PREFIX) && !query.includes('{{') && answerOf(query) === undefined) {
      ctx.warn(
        'data-file-missing',
        `${ctx.describe(element.id)} reads ${query}, and there is no such file among the data its server reads, or it is not JSON: it is answered nothing on every visit. Write the file, or name one there is.`,
        element.id
      );
    }
  }
};

/** A provider's `notFound` read against its answer: through a branch it does not have, every address is a 404, or none. */
const checkNotFound = (ctx: LintContext, provider: Element, published: unknown): void => {
  const template = textOf(provider.attributes.notFound);
  if (published === undefined || template === '') {
    return;
  }

  for (const path of new Set(templatePaths(template))) {
    const [root, ...steps] = pathSteps(path);
    const reach = followPath(published, steps);
    if (root === 'source' && !reach.found && isWrongPath(reach, steps.length, false)) {
      ctx.warn(
        'path-not-in-data',
        `${ctx.describe(provider.id)} reads \`${path}\` for its notFound, and ${textOf(provider.attributes.query)} has no such path — ${stoppedAt(root, reach)}.`,
        provider.id,
        { source: path }
      );
    }
  }
};

/**
 * Every binding onto a provider whose answer the author can read (`data` — a JSON file the project serves), held to
 * that answer: a path it does not have is the binding that renders nothing, found where it is written instead of on a
 * page that was served empty. A provider fed by a connector or an action publishes its own slice, which no file says,
 * and a `query` with `{{tokens}}` is asked of the visitor's route and state: both are left unchecked.
 */
export const lintDataPaths = (ctx: LintContext): void => {
  const { data, serverData } = ctx.catalogs;
  if (!data && !serverData) {
    return;
  }

  // The project's own data first: `/data/…` is its, wherever `public/` has a folder of that name — as the server reads.
  const answerOf = (query: string): unknown => serverData?.(query) ?? data?.(query);

  const answers = new Map<string, unknown>();
  const answer = (providerId: string): unknown => {
    if (answers.has(providerId)) {
      return answers.get(providerId);
    }

    const provider = ctx.flat[providerId] as (typeof ctx.flat)[string] | undefined;
    const query = textOf(provider?.attributes.query);
    const fed = ['connector', 'action'].some(key => textOf(provider?.attributes[key]) !== '');
    const sample = provider && query && !fed && !query.includes('{{') ? answerOf(query) : undefined;
    const published = sample === undefined ? undefined : { status: 200, data: sample, ...PUBLISHED_STATE };
    answers.set(providerId, published);

    return published;
  };

  if (serverData) {
    lintServerDataReads(ctx);
    lintMissingFiles(ctx, answerOf);
  }

  for (const element of Object.values(ctx.flat)) {
    checkNotFound(ctx, element, answer(element.id));
    for (const binding of Object.values(element.definition.bindings ?? {}).flat()) {
      if (binding.enabled === false || !binding.source.startsWith(PROVIDER)) {
        continue;
      }

      const [root, ...path] = pathSteps(binding.source);
      const published = answer(root.slice(PROVIDER.length));
      if (published === undefined) {
        continue;
      }

      const reach = followPath(published, path);
      const rows = element.definition.type === 'list' && binding.to === 'items';
      if (!reach.found && isWrongPath(reach, path.length, rows)) {
        const query = textOf(ctx.element(root.slice(PROVIDER.length))?.attributes.query);
        ctx.warn(
          'path-not-in-data',
          `${ctx.describe(element.id)} reads \`${binding.source}\` for its ${binding.to}, and ${query} has no such path — ${stoppedAt(root, reach)}.`,
          element.id,
          { source: binding.source }
        );
      }
    }
  }
};
