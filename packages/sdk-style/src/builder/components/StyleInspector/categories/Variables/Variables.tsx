import Button from '@plitzi/plitzi-ui/Button';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { StyleVariables } from '@plitzi/sdk-variables/builder';

import useConfirm from '../../../useConfirm';
import { VARIABLES_KEYS } from '../../categoryKeys';
import CategoryContainer from '../../components/CategoryContainer';
import { WHOLE_ROW } from '../../components/CategoryRows';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleVariableCategory, StyleVariableValue } from '@plitzi/sdk-shared';

export type VariablesProps = {
  replaceTokens?: boolean;
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const Variables = ({ isCollapsed, onCollapse }: VariablesProps) => {
  const { displayMode, selector } = use(StyleInspectorContext);
  const { builderHandler } = use(BuilderContext);
  const confirm = useConfirm();
  const { addToast } = useToast();
  const [adding, setAdding] = useState(false);

  const handleAdd = useCallback(() => setAdding(true), []);

  const handleAddingEnd = useCallback(() => setAdding(false), []);

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('variables', isCollapsed), [onCollapse]);

  const handleAddStyleVariable = useCallback(
    (variable: { name: string; category: StyleVariableCategory; value: StyleVariableValue }) => {
      const { name, category, value } = variable;
      if (!selector) {
        return false;
      }

      if (selector.variables?.[category]?.[name]) {
        addToast(
          <span>
            Variable with the name <b>{name}</b> already exists
          </span>,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );

        return false;
      }

      builderHandler('styleAddSelectorVariable', displayMode, selector.name, category, name, value);

      return true;
    },
    [addToast, builderHandler, displayMode, selector]
  );

  const handleUpdateStyleVariable = useCallback(
    (variable: { name: string; category: StyleVariableCategory; value: StyleVariableValue }) => {
      if (!selector) {
        return;
      }

      builderHandler(
        'styleUpdateSelectorVariable',
        displayMode,
        selector.name,
        variable.category,
        variable.name,
        variable.value
      );
    },
    [builderHandler, displayMode, selector]
  );

  const handleRemoveStyleVariable = useCallback(
    async (category: StyleVariableCategory, name: string) => {
      if (!selector) {
        return;
      }

      const response = await confirm({
        title: `Remove the variable “${name}”?`,
        body: 'What uses it inside this class will lose that value.',
        action: 'Remove'
      });

      if (response) {
        builderHandler('styleRemoveSelectorVariable', displayMode, selector.name, category, name);
      }
    },
    [builderHandler, displayMode, selector, confirm]
  );

  if (!selector) {
    return undefined;
  }

  return (
    <CategoryContainer title={VARIABLES_KEYS.title} isCollapsed={isCollapsed} onCollapse={handleCollapse}>
      <div className={clsx(WHOLE_ROW, 'flex flex-col gap-2')}>
        <StyleVariables
          variables={selector.variables}
          adding={adding}
          onAddingEnd={handleAddingEnd}
          onAdd={handleAddStyleVariable}
          onUpdate={handleUpdateStyleVariable}
          onRemove={handleRemoveStyleVariable}
        />
        {!adding && (
          <Button size="xs" intent="secondary" className="self-start" onClick={handleAdd}>
            <Button.Icon icon="fa-solid fa-plus" />
            New variable
          </Button>
        )}
      </div>
    </CategoryContainer>
  );
};

export default Variables;
