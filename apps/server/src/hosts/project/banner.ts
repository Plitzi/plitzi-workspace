import { styleText } from 'node:util';

/** What a project's server says about itself once its port answers: which build, what it serves, where to open it. */
export type StartupFacts = {
  /** `@plitzi/sdk-server`'s own version (`ownVersion`): the first thing asked of a server that misbehaves. */
  version: string;
  space: string;
  /** Where the space is read from: the project's own source (`local`), or Plitzi (`cloud`) and what of it. */
  source: string;
  mode: string;
  /** This machine's address, with no trailing slash. */
  local: string;
  /** The addresses another device on the network opens, when it is open to one. */
  network: readonly string[];
  /** What `HOST` is, said beside the network's addresses. */
  host: string;
  /** Said in the network's place while only this machine reaches it; left out, so is the line. */
  networkHint?: string;
  /** Since the process started: what someone waited before the first page could be asked. */
  readyMs: number;
};

type Format = Parameters<typeof styleText>[0];

/** Coloured only on a terminal that takes it: `styleText` checks the stream and `NO_COLOR`/`FORCE_COLOR` itself. */
const paint = (format: Format, text: string): string => styleText(format, text, { stream: process.stdout });

const elapsed = (ms: number): string => (ms < 1000 ? `${String(Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`);

const row = (label: string, value: string): string => `  - ${`${label}:`.padEnd(10)}${value}`;

/** The lines, in order — a blank one around them, so the banner stands apart from what was said before and after. */
export const startupBanner = (facts: StartupFacts): string[] => {
  const network =
    facts.network.length > 0
      ? `${facts.network.map(address => `${address}/`).join(', ')} ${paint('dim', `— anyone on this network can open it (HOST=${facts.host})`)}`
      : facts.networkHint && paint('dim', facts.networkHint);

  return [
    '',
    `  ${paint(['magenta', 'bold'], '▲')} ${paint('bold', '@plitzi/sdk-server')} ${facts.version}`,
    row('Space', facts.space),
    row('Source', facts.source),
    row('Mode', facts.mode),
    row('Local', `${facts.local}/`),
    ...(network ? [row('Network', network)] : []),
    '',
    `  ${paint('green', '✓')} Ready in ${elapsed(facts.readyMs)}`,
    ''
  ];
};
