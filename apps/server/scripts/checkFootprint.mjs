import fs from 'fs';
import { registerHooks } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * What importing `@plitzi/sdk-server` loads, module by module and package by package — Plitzi's own and every other —
 * held to a budget, run against the build (`yarn check:server-footprint`; CI runs it after `build:prod`).
 *
 * Every server built on this package pays it at start: the dev server, production, `createAuthoringHost`, each
 * `authorIsolated` child. A package imported by its folders loads that folder's whole barrel, so one import from a
 * folder that also holds the browser's hooks, or a helper that pulls a heavy library, brings it along and nothing else
 * would say so — date-fns, through `@plitzi/sdk-shared/helpers`, was half of the server's start once.
 *
 * A module more fails and names what came in, as does a package the budget does not list. A module fewer of a
 * `@plitzi` package fails too, asking for the budget to be lowered, so what was won stays won; of another package it
 * is only said, since upgrading it is what changes it.
 */

const BUDGET = {
  // 205: the job queue's rules are one module every queue shares (`queueRules`), and the default queue is the fleet's
  // (`fleetJobQueue`); the file queue is loaded only by who uses it (`@plitzi/sdk-actions`, a project's server).
  // 207: a provider's server `query` read from an external URL (`externalQueryReader`), and the page handler's error
  // page escaped by the one helper (`escapeHtml`).
  // 209: a space's `/sitemap.xml` (`sitemapXml`), and the space a request is served, read once for it and `robots.txt`
  // (`servedSpace`).
  // 31: its `dist` in chunks (`vite.config.ts`, `chunkFileNames`), a module for each and not for every file of the source.
  // A module more is a chunk more: what loads only for some (the project's bundle, `./bundle`) stays out of these.
  // 14: the server it was built on left for `@plitzi/sdk-kernel` (docs/en/server-packages.md), and its chunks with it.
  // 10: the actions engine is handed to a page server (`createPlatform`), never imported by it (docs/en/server-packages.md, D11).
  // 8: and it lives in `@plitzi/sdk-actions` now, its configuration's seam with it.
  // 7: a chunk fewer since the stats and the log tail are the kernel's.
  // 8: where the SDK's files are (`sdkAssets`), a chunk of its own since the deploys read it too (`./deploy`).
  // 9: a server makes its people's auth from `adapters.users` itself, its providers' sign-in among it.
  // 10: the drafts a preview shows kept in the deployment's Redis (`redisDraftStore`), shared with the `./cache` entry.
  '@plitzi/sdk-server': 10,
  // 14: the entries the page server reaches (`http`, `identity`, `deployment`, `cache`, `log`, `outbound`, `build`) and
  // the chunks they share.
  // 16: the space's data folder (`data`), read by a `/data/<file>` provider, and the pub/sub a cache bus travels on
  // (`pubsub`).
  // 18: who may see a debug trace (`identity/debugAuthorization`, the render's and a call's) and the account store's
  // password hashing (`identity/passwords`), both the kernel's since the store is (docs/en/server-packages.md).
  // 20: `/_stats` and its recorder (`stats`), mounted by every server beside `/health` (docs/en/server-packages.md).
  // 21: each process's last lines at every level (`log/tail`), what `/_stats/logs` answers.
  // 22: `isRecord`, written once for the fleet channel, the pools' stats and a site password's check (`data/isRecord`).
  // 23: a tenant's personal data sealed in the file the server keeps its tenants in (`sealing`, `createFileTenants`).
  // 25: `tokens`, now that a server makes its people's auth from `adapters.users` itself — `jsonwebtoken`
  // still loads only with the first credential it signs or checks (`jsonWebTokens`).
  // 27: the Redis a deployment's processes share (`redis`, ServerBaseConfig.redis), and the pub/sub over it, a chunk
  // now that both `pubsub` and `redis` export it.
  // 28: the outbound guard's private networks, a chunk now that `http` reads them too — a visitor's address is believed
  // from a proxy of the deployment's own network alone (`clientIpOf`).
  // 32: maintenance — the deployment's, watched by every HTTP server before it listens (`maintenance/answer`, its state
  // in Redis or a file), and a space's: its stage, its state and the server's page where the space has none.
  // 33: `engine`, values now — what a run wrote of a space's data, said on the page cache bus (`dataChanges`).
  // 34: a visitor's cookies, read by one function (`identity/cookies`) that no malformed one stops.
  // 35: the one comparison of a secret (`secrets`), which each reader had written for itself.
  '@plitzi/sdk-kernel': 35,
  // 147: a provider's `when`, read by the page server as the browser reads it (`providerWhen`, `providerAnswer`, and the
  // global sources' names it tells apart) — and its `input`, resolved with the browser's own bindings and transformers
  // (`serverInputOf`, `getBindingsDetails`, `dataSource/utility`): a date formatted in an input is the same on both.
  // 150: its server `query` (`serverQuery`) over the space's variables, resolved as the browser resolves them
  // (`dataSource/variables` — an entry of its own, so the computed values and their `deepEqual` stay the browser's).
  // 151: which pages a sitemap lists (`navigation/sitemap`), the rule the builder's map of pages shows too.
  // 152: the Trusted Types policies' names (`security`), which a page's policy lists and the SDK creates.
  // 158: what a run and the functions runner say to each other, and the `ctx` vocabulary (`functions`), moved here from
  // sdk-server so both sides of the wire share them (docs/en/server-packages.md, D5).
  // 160: what both sides of a runtime read (`functions/runtime`), and `defineFunctions`, which a space's bundle is built
  // with (`functions/contract`): the platform no longer reaches into `@plitzi/sdk-runtime` for them.
  // 133: the engine's vocabulary — actions, connectors, the functions protocol — no longer loads with a page server.
  // 134: the flags a request forces (`flags/overrides`), read by the render and by a call alike.
  // 142: the rule evaluator and the lodash-like helpers are sdk-shared's own (`conditions`, `helpers/lodash`), in place of
  // plitzi-ui's 19 modules; the persisted state and the theme's and network's React parts moved to folders the server
  // never imports (`store`, `theme/react`, `network/react`), which took nexus off it (docs/en/server-packages.md, D13).
  // 143: CPU and memory in one scale each (`helpers/resources`), a pure helper of the `helpers` barrel.
  // 146: the space sent in parts (`schema/documentParts`, which the page server splits a space with) and the brand's mark
  // (`schema/plitziMark`, the default favicon) — and one this budget left out when it was set: the commit that wrote 143
  // loaded 144 (measured on it, 2026-11-12).
  // 148: the client headers a server of the owner's own is told it is behind with (`clients`), and the 404 page of a
  // folder (`navigation/notFoundPages`) — pure, a part of the barrel the sitemap and the routes are read from.
  // 152: the A/B tests (`experiments`): the variants a render draws for its visitor, the cookie the HTML cache is keyed
  // by, and the ones a tester forces (`forcedExperiments`) — pure, no React.
  // 153: a visitor's places in the gradual rollouts of the flags (`flags/rollout`), drawn and keyed the same way.
  // 155: what the space's audiences read of a visitor (`audiences`), read off the request and keyed the same way.
  // 157: whether a space shows things by the time (`timeWindows`), drawn at the instant the page renders.
  // 159: the Variants element's own (`variants`): the experiments and the audiences are read off its variants.
  // 160: the countdown's (`timeWindows/countdown`), whose type makes a space read the clock as a time window does.
  // 161: whether a space reads the page's clock (`timeWindows/clock`), its templates' `time.*` and `ago` among it.
  // 171: a space serving many businesses (`tenants`: its contract, the brand a page wears and its identity, the path a
  // page is under) — the brand's colour scale (`color`), its tokens as CSS (`style/variablesCss`), the roles a tenant
  // gives (`auth/visitorRoles`); measured on the commit that raised it.
  // 173: who a page is for (`tenants/pageTenant`: a business's, or none) and the statuses a tenant moves through, now a
  // value the engine's `tenant.setStatus` checks (`tenants/types`) — both pure, read through the `tenants` barrel.
  // 175: the visitor's cookie consent (`consent`), read off its cookie as the page is drawn — the banner said once, and an
  // embed or a video that waits for its cookies drawn as the visitor decided. A tenant's billing stays out: its own entry
  // (`tenants/billing`), never read by a page server.
  // 176: the tenants a space was taken out of Plitzi with (`tenants/taken`), checked as a project's server starts.
  // 177: the operators a condition compares with (`conditions/types`, `CONDITION_OPERATORS`), a value now — the flags'
  // conditions are evaluated where the server draws a page.
  // 178: the addresses no tenant may be named after (`tenants/routes`), which `tenant.create` reads off the space — the
  // router's own reading of a page's path (`navigation/routes`) was loaded already.
  // 179: a page's type (`navigation/pageTypes`): its maintenance page, drawn while the space is under maintenance.
  // 180: where that page is kept for when the server cannot be reached (`navigation/offline`): its copy and the worker.
  // 181: a branch's name and environment (`branches`), which a branch's preview address is read by (`snapshotPreview`).
  // 182: a first visit asked for (`state/freshVisit`): the painted cookie and the page cache leave it out then.
  // 184: a colour token kept as an object of its schemes (`style/colorVariables`), which a tenant's brand writes its
  // tokens as, and the shapes a style variable is held to (`style/variableShapes`), read where a style is saved — both
  // pure, through the `style` barrel.
  // 186: what a name reads as in an address (`slugOf`), for a page's and a branch's.
  // 185: what a transformer reads beside its value (`transformerPaths`): a date told as an age reads the page's clock.
  // 187: where an address no page answers leads on (`navigation/redirects`), asked before its 404 is drawn.
  // 188: the kinds of content a policy lists (`responseSecurity`) — a refused script is said with the option that allows it.
  // 194: the generic helpers plitzi-ui had copies of have their home in `helpers/lodash`, and the six it lacked — `pick`,
  // `isEmpty`, `snakeCase`, `upperFirst`, `debounce`, `throttle` — come with the `helpers` barrel, a few lines each.
  // 195: what a person calls an element by (`schema/elementName`), read by the builder's tests and by authoring's
  // suggestions, in the `schema` barrel beside the rest that reads an element.
  '@plitzi/sdk-shared': 195,
  '@plitzi/nexus': 0,
  '@plitzi/plitzi-ui': 0,
  '@plitzi/plitzi-sdk': 1,
  // 8: its prerender (`react-dom/static`): a page kept as a shell without its server providers (`postponed.tsx`).
  'react-dom': 8,
  react: 6,
  // 63: `dateConverter`, a transformer a provider's input may be bound through (`format`, `parse`, three locales).
  'date-fns': 61,
  ejs: 2,
  scheduler: 2,
  esbuild: 1
};

const here = path.dirname(fileURLToPath(import.meta.url));
const owners = new Map();

/** The package a loaded file belongs to: the `name` of the nearest `package.json` above it. */
const ownerOf = file => {
  for (let dir = path.dirname(file); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (owners.has(dir)) {
      return owners.get(dir);
    }

    const manifest = path.join(dir, 'package.json');
    if (fs.existsSync(manifest)) {
      const { name } = JSON.parse(fs.readFileSync(manifest, 'utf-8'));
      if (name) {
        owners.set(dir, { name, dir });

        return owners.get(dir);
      }
    }
  }

  return undefined;
};

const loaded = new Map();
/** Who first imported each file: what a module over the budget is said with, so the barrel that brought it is named. */
const importers = new Map();
registerHooks({
  resolve(specifier, context, next) {
    const resolved = next(specifier, context);
    if (resolved.url.startsWith('file:') && !importers.has(resolved.url) && context.parentURL?.startsWith('file:')) {
      importers.set(resolved.url, fileURLToPath(context.parentURL));
    }

    return resolved;
  },
  load(url, context, next) {
    if (url.startsWith('file:')) {
      const file = fileURLToPath(url);
      const owner = ownerOf(file);
      if (owner) {
        const importer = importers.get(url);
        const by = importer ? ownerOf(importer) : undefined;
        const from =
          importer && by ? ` ← ${by.name === owner.name ? '' : `${by.name} `}${path.relative(by.dir, importer)}` : '';
        loaded.set(owner.name, [...(loaded.get(owner.name) ?? []), `${path.relative(owner.dir, file)}${from}`]);
      }
    }

    return next(url, context);
  }
});

process.chdir(path.join(here, '..'));
await import('@plitzi/sdk-server');

const problems = [];
const notes = [];
const where = 'BUDGET in apps/server/scripts/checkFootprint.mjs';
for (const name of new Set([...Object.keys(BUDGET), ...loaded.keys()])) {
  const files = loaded.get(name) ?? [];
  const budget = BUDGET[name] ?? 0;
  if (files.length > budget) {
    problems.push(
      `${name}: ${String(files.length)} modules, over its budget of ${String(budget)}. If each is one the server uses, ` +
        `raise ${where}; if a folder barrel brought the browser's code or a heavy library along, import what the ` +
        `server uses from an entry without it. Loaded, each with what imported it first:\n  ${files.sort().join('\n  ')}`
    );
  } else if (files.length < budget) {
    (name.startsWith('@plitzi/') ? problems : notes).push(
      `${name}: ${String(files.length)} modules, under its budget of ${String(budget)} — lower ${where} to it, so ` +
        'they cannot come back unnoticed.'
    );
  }
}

for (const note of notes) {
  console.warn(note);
}

if (problems.length > 0) {
  console.error(`What @plitzi/sdk-server loads is not its budget:\n\n${problems.join('\n\n')}`);
  process.exit(1);
}

console.log(
  `@plitzi/sdk-server loads its budget: ${Object.entries(BUDGET)
    .map(([name, count]) => `${name} ${String(count)}`)
    .join(', ')}.`
);
