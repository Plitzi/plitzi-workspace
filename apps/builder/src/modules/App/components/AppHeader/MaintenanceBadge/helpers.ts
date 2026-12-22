import type { TSpaceMaintenanceEntry } from '@plitzi/sdk-shared/network';

/** An environment as a person reads it: `main` is the draft at the space's own address. */
const environmentName = (environment: string): string => (environment === 'main' ? 'the draft' : environment);

/** What the header says of the space's maintenance, or nothing while no environment is under one. */
export type MaintenanceWords = { label: string; title: string };

/**
 * The environments under maintenance, as the header names them: one by its name, several by how many, and every one
 * in the title — with the words its visitors read, when it was given some.
 */
export const maintenanceWords = (entries: readonly TSpaceMaintenanceEntry[]): MaintenanceWords | undefined => {
  const held = entries.filter(entry => entry.since);
  if (held.length === 0) {
    return undefined;
  }

  const label =
    held.length === 1
      ? `Maintenance · ${environmentName(held[0].environment)}`
      : `Maintenance · ${String(held.length)} environments`;
  const lines = held.map(entry => {
    const told = entry.message ? ` — “${entry.message}”` : '';

    return `${environmentName(entry.environment)}${told}`;
  });

  return {
    label,
    title: `Under maintenance: visitors see the maintenance page and nothing in the space runs.\n${lines.join('\n')}`
  };
};
