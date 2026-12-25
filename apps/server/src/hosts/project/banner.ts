import { styleText } from 'node:util';

import { oauthCallbackUrlOn } from '@plitzi/sdk-actions/functions';

/** What a project's server says about itself once its port answers: which build, what it serves, where to open it. */
export type StartupFacts = {
  /** `@plitzi/sdk-server`'s own version (`ownVersion`): the first thing asked of a server that misbehaves. */
  version: string;
  space: string;
  /** Where the space is read from: the project's own source (`local`), or Plitzi (`cloud`) and what of it. */
  source: string;
  mode: string;
  /** What the mode changes, when it is not what a server started like this usually serves. */
  modeHint?: string;
  /** This machine's address, with no trailing slash. */
  local: string;
  /** The addresses another device on the network opens, when it is open to one. */
  network: readonly string[];
  /** What `HOST` is, said beside the network's addresses. */
  host: string;
  /** Said in the network's place while only this machine reaches it; left out, so is the line. */
  networkHint?: string;
  /** Where OAuth providers send a visitor back, when a function signs in with one, and what to know of it. */
  oauth?: { callback: string; hint: string };
  /** Since the process started: what someone waited before the first page could be asked. */
  readyMs: number;
};

type Format = Parameters<typeof styleText>[0];

/** Coloured only on a terminal that takes it: `styleText` checks the stream and `NO_COLOR`/`FORCE_COLOR` itself. */
const paint = (format: Format, text: string): string => styleText(format, text, { stream: process.stdout });

const elapsed = (ms: number): string => (ms < 1000 ? `${String(Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`);

/** A row, and what else it says under it, in line with its value. */
const row = (label: string, value: string, ...under: string[]): string[] => [
  `  - ${`${label}:`.padEnd(10)}${value}`,
  ...under.map(line => `${' '.repeat(14)}${line}`)
];

/** The address to register with each provider: fixed (`callbackOrigin`), or each domain's own. */
export const oauthFacts = (
  callbackOrigin: string | undefined,
  { localUrl, network }: { localUrl: string; network: readonly string[] }
): NonNullable<StartupFacts['oauth']> => {
  if (callbackOrigin === undefined) {
    return {
      callback: oauthCallbackUrlOn('https://<your domain>'),
      hint: 'register it with each provider for every domain the site answers on (PUBLIC_URL fixes one)'
    };
  }

  // Open to the network and coming back to loopback: a sign-in another device starts lands on that device's own.
  const loopback = network.length > 0 && callbackOrigin === new URL(localUrl).origin;

  return {
    callback: oauthCallbackUrlOn(callbackOrigin),
    hint: `register it with each provider${loopback ? '; to sign in from another device, give this server a name providers accept: functions.oauth.callbackOrigin, or PUBLIC_URL' : ''}`
  };
};

/** The lines, in order — a blank one around them, so the banner stands apart from what was said before and after. */
export const startupBanner = (facts: StartupFacts): string[] => {
  const dim = (text: string | undefined): string[] => (text === undefined ? [] : [paint('dim', text)]);
  const [address, ...others] = facts.network.map(each => `${each}/`);
  const network =
    facts.network.length === 0
      ? dim(facts.networkHint).flatMap(hint => row('Network', hint))
      : row('Network', address, ...others, ...dim(`anyone on this network can open it (HOST=${facts.host})`));

  return [
    '',
    `  ${paint(['magenta', 'bold'], '▲')} ${paint('bold', '@plitzi/sdk-server')} ${facts.version}`,
    ...row('Space', facts.space),
    ...row('Source', facts.source),
    ...row('Mode', facts.mode, ...dim(facts.modeHint)),
    ...row('Local', `${facts.local}/`),
    ...network,
    ...(facts.oauth ? row('OAuth', facts.oauth.callback, ...dim(facts.oauth.hint)) : []),
    '',
    `  ${paint('green', '✓')} Ready in ${elapsed(facts.readyMs)}`,
    ''
  ];
};
