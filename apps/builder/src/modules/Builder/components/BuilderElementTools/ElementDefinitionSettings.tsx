import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Input from '@plitzi/plitzi-ui/Input';
import KVInput from '@plitzi/plitzi-ui/KVInput';
import { useCallback, useMemo, useState } from 'react';

import { slugifyElementId } from '@plitzi/sdk-schema';
import { get } from '@plitzi/sdk-shared/helpers';
import ToolGroup, { ToolButton } from '@pmodules/App/components/ToolGroup';

import type { Element } from '@plitzi/sdk-shared';

export type ElementDefinitionSettingsProps = {
  definition: Element['definition'];
  /** The one name this element answers to. Editing it renames the element across the whole document. */
  id: string;
  /** Why this id cannot be used here, or null when it is free. Given the slugified id, never the raw typing. */
  getNameConflict: (id: string) => string | null;
  /** `undefined` removes the key, handing the decision back to the element's type. */
  onUpdate?: (key: string, value: string | boolean | number | object | undefined, isDefinition?: boolean) => void;
  onRename: (id: string) => void;
};

/** What the element is: the name it answers to and, on asking, its label, its style variants and whether it starts shown. */
const ElementDefinitionSettings = ({
  definition,
  id,
  getNameConflict,
  onUpdate,
  onRename
}: ElementDefinitionSettingsProps) => {
  const [showStyleVariants, setShowStyleVariants] = useStorage('builder-state.elementTools.showStyleVariants', false);
  const [showLabel, setShowLabel] = useStorage('builder-state.elementTools.showLabel', false);
  const [name, setName] = useState(id);
  const { label, initialState, styleSelectors } = definition;
  const visibility = useMemo(() => get(initialState, 'visibility', true), [initialState]);
  const styleVariant = useMemo(() => get(initialState, 'styleVariant'), [initialState]);
  const keysAllowed = useMemo(
    () =>
      Object.entries(styleSelectors).flatMap(([styleSelector, selectors]) => {
        const selectorsArr = selectors ? [definition.type, ...selectors.split(' ')] : [definition.type];

        return selectorsArr.map(selector => ({
          value: `${selector}.${styleSelector}`,
          label: `${selector} (${styleSelector})`
        }));
      }),
    [definition.type, styleSelectors]
  );

  const handleClickStyleVariants = useCallback(() => setShowStyleVariants(state => !state), [setShowStyleVariants]);

  const handleClickLabel = useCallback(() => setShowLabel(state => !state), [setShowLabel]);

  // What a person types is slugified into the id it will become, and it is that id which is checked and committed —
  // so the field accepts prose ("Hero section") and the document still gets a key it can hold.
  const nextId = useMemo(() => slugifyElementId(name), [name]);

  const nameError = useMemo(() => {
    if (!name || nextId === id) {
      return '';
    }

    if (!nextId) {
      return 'A name must start with a letter';
    }

    return getNameConflict(nextId) ?? '';
  }, [name, nextId, id, getNameConflict]);

  const handleBlurName = useCallback(() => {
    if (nameError || !nextId || nextId === id) {
      setName(id);

      return;
    }

    onRename(nextId);
  }, [nameError, nextId, id, onRename]);

  const handleChangeLabel = useCallback((value: string) => onUpdate?.('label', value, true), [onUpdate]);

  const handleChangeStyleVariant = useCallback(
    (_value: [string, string][], valueObj: object) => {
      onUpdate?.('initialState', { ...initialState, styleVariant: valueObj }, true);
    },
    [initialState, onUpdate]
  );

  const handleClickVisibility = useCallback(
    () => onUpdate?.('initialState', { ...initialState, visibility: !visibility }, true),
    [onUpdate, initialState, visibility]
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          className="grow"
          placeholder="hero"
          size="sm"
          value={name}
          error={nameError}
          title="This element’s name. Layers, bindings and interactions all use it. If you rename it, everything that refers to it is updated."
          onChange={setName}
          onBlur={handleBlurName}
        />
        <ToolGroup label="More of the element">
          <ToolButton title="Label" icon="fa-solid fa-tag" active={showLabel} onClick={handleClickLabel} />
          <ToolButton
            title="Style variants"
            icon="fa-solid fa-swatchbook"
            active={showStyleVariants}
            onClick={handleClickStyleVariants}
          />
          <ToolButton
            title="Visibility"
            hint={visibility ? 'visible at first. Click to start hidden' : 'hidden at first. Click to start visible'}
            icon={visibility ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash'}
            onClick={handleClickVisibility}
          />
        </ToolGroup>
      </div>
      {showLabel && (
        <Input
          size="xs"
          label="Label"
          placeholder="Hero section"
          value={label}
          title="Only for display. Bindings and interactions use the name above."
          onChange={handleChangeLabel}
        />
      )}
      {showStyleVariants && (
        <KVInput
          size="xs"
          label="Style variants"
          value={styleVariant}
          allowDuplicateKeys
          keysAllowed={keysAllowed}
          required={false}
          clearable
          onChange={handleChangeStyleVariant}
        />
      )}
    </div>
  );
};

export default ElementDefinitionSettings;
