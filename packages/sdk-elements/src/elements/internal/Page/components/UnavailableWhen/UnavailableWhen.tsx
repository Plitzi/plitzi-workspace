import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import { UNAVAILABLE_SCENARIOS } from '@plitzi/sdk-shared/navigation';

import { UNAVAILABLE_SCENARIO_LABELS } from '../../settingsSummary';

import type { UnavailableScenario } from '@plitzi/sdk-shared/navigation';
import type { ChangeEvent } from 'react';

/** A provider the page cannot go without, and the page (or layout) it is on, by name. */
export type EssentialProvider = { id: string; on: string };

export type UnavailableWhenProps = {
  /** The scenarios the page is drawn in (`unavailableWhen`). */
  value: readonly UnavailableScenario[];
  /** The space's providers marked essential: what the two provider scenarios are about. */
  essentials: readonly EssentialProvider[];
  onChange: (value: UnavailableScenario[]) => void;
};

type ScenarioProps = {
  scenario: UnavailableScenario;
  checked: boolean;
  onToggle: (scenario: UnavailableScenario, on: boolean) => void;
};

const Scenario = ({ scenario, checked, onToggle }: ScenarioProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onToggle(scenario, e.target.checked),
    [onToggle, scenario]
  );
  const { label, help } = UNAVAILABLE_SCENARIO_LABELS[scenario];

  return (
    <div className="flex flex-col">
      <Checkbox label={` ${label}`} checked={checked} onChange={handleChange} size="xs" />
      <span className="text-ui-fg-subtle pl-5 text-xs">{help}</span>
    </div>
  );
};

/** When the space's unavailable page is drawn: each scenario a box, in the order they are said everywhere. */
const UnavailableWhen = ({ value, essentials, onChange }: UnavailableWhenProps) => {
  const handleToggle = useCallback(
    (scenario: UnavailableScenario, on: boolean) =>
      onChange(UNAVAILABLE_SCENARIOS.filter(each => (each === scenario ? on : value.includes(each)))),
    [onChange, value]
  );

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">Shown when</span>
      {UNAVAILABLE_SCENARIOS.map(scenario => (
        <Scenario key={scenario} scenario={scenario} checked={value.includes(scenario)} onToggle={handleToggle} />
      ))}
      {essentials.length === 0 && (
        <span className="text-ui-fg-subtle text-xs">
          No provider of this space is marked essential, so the last two never happen: tick “Essential to the page” on a
          server provider the page cannot go without.
        </span>
      )}
      {essentials.length > 0 && (
        <div className="flex flex-col text-xs">
          <span className="text-ui-fg-muted">Essential providers</span>
          {essentials.map(({ id, on }) => (
            <span key={id} className="text-ui-fg-subtle">
              <code>{id}</code> on {on}
            </span>
          ))}
        </div>
      )}
      {value.length === 0 && (
        <span className="text-ui-fg-subtle text-xs">
          In none: the page is never drawn. Tick one, or make it a page.
        </span>
      )}
    </div>
  );
};

export default UnavailableWhen;
