import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import ElementAnchor from './ElementAnchor';
import ElementFlagGate from './ElementFlagGate';
import { DEFER_MODES, isLoadStrategy, LOAD_STRATEGIES, NO_FLAGS } from './helpers';

import type { Element, ElementLoadStrategy } from '@plitzi/sdk-shared';

export type ElementPageSettingsProps = {
  definition: Element['definition'];
  /** Whether the element's TYPE holds children — an instance's own `items` is not a reliable answer. */
  canHoldItems?: boolean;
  /** What the element's type declares, which is what an instance with no strategy of its own follows. */
  declaredLoadStrategy?: ElementLoadStrategy;
  /** The feature flags the space declares — what the element's gate may name. */
  flagNames?: string[];
  /** `undefined` removes the key, handing the decision back to the element's type. */
  onUpdate?: (key: string, value: string | boolean | object | undefined, isDefinition?: boolean) => void;
};

/**
 * How the element takes its place in the page, whatever it is: when its content loads, whether the page waits for its
 * data, the address a link reaches it at and the flag it is under. After the element's own settings: its words are what
 * most people come for, and these the few who know why.
 */
const ElementPageSettings = ({
  definition,
  canHoldItems = false,
  declaredLoadStrategy = 'eager',
  flagNames = NO_FLAGS,
  onUpdate
}: ElementPageSettingsProps) => {
  const { type, loadStrategy, runtime, defer, anchor, flag } = definition;
  const isPage = type === 'page';

  // Only for what holds content, and never for a page: the strategy decides when an element's ITEMS mount relative to
  // its visibility, and a page is not hidden the way a modal is.
  const showLoadStrategy = canHoldItems && !isPage;

  // Only what the page server resolves is waited for by the page; one deferred while it was not shows the switch too,
  // to undo what Space Issues refuses (`element-defer`).
  const showDefer = runtime === 'server' || defer !== undefined;
  const deferMode = defer === undefined ? '' : defer ? 'true' : 'false';

  const handleChangeLoadStrategy = useCallback(
    (value: string) => onUpdate?.('loadStrategy', isLoadStrategy(value) ? value : undefined, true),
    [onUpdate]
  );

  const handleChangeDefer = useCallback(
    (value: string) => onUpdate?.('defer', value === 'true' ? true : value === 'false' ? false : undefined, true),
    [onUpdate]
  );

  // A page with no flag to be under has nothing here.
  if (isPage && !showDefer && flagNames.length === 0 && !flag) {
    return null;
  }

  return (
    <section className="border-ui-line mt-1 flex flex-col gap-3 border-t pt-3 pb-2" aria-label="On the page">
      <span className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">On the page</span>
      {showLoadStrategy && (
        <div className="flex flex-col gap-1">
          <Select size="xs" label="Load content" value={loadStrategy ?? ''} onChange={handleChangeLoadStrategy}>
            <option value="">Default — {LOAD_STRATEGIES[declaredLoadStrategy].label}</option>
            {Object.entries(LOAD_STRATEGIES).map(([value, strategy]) => (
              <option key={value} value={value}>
                {strategy.label}
              </option>
            ))}
          </Select>
          <span className="text-ui-fg-subtle text-xs">
            {LOAD_STRATEGIES[loadStrategy ?? declaredLoadStrategy].help} While you edit, everything stays loaded.
          </span>
        </div>
      )}
      {showDefer && (
        <div className="flex flex-col gap-1">
          <Select size="xs" label="Wait for its data" value={deferMode} onChange={handleChangeDefer}>
            {Object.entries(DEFER_MODES).map(([value, mode]) => (
              <option key={value} value={value}>
                {mode.label}
              </option>
            ))}
          </Select>
          <span className="text-ui-fg-subtle text-xs">
            {DEFER_MODES[deferMode].help} The page always waits for data used by its title or its 404.
          </span>
        </div>
      )}
      {!isPage && <ElementAnchor anchor={anchor} onUpdate={onUpdate} />}
      <ElementFlagGate gate={flag} flagNames={flagNames} isPage={isPage} onUpdate={onUpdate} />
    </section>
  );
};

export default ElementPageSettings;
