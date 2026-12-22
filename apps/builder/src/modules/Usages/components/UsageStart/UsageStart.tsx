import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { ALL_ELEMENTS, COMPONENTS } from '@pmodules/Elements/ElementHelper';

import type { UsageCategory } from '../../helpers/usageIndex';

const LABELS: Record<UsageCategory, string | undefined> = {
  components: 'Go to components',
  // A class is made by styling an element, whichever it is: there is no one place to send a person to.
  classes: undefined,
  variables: 'Go to variables',
  dataSources: 'See the data elements'
};

export type UsageStartProps = { category: UsageCategory };

/** Where the first of a kind is made, opened: the panel that makes it, on the part of it that does. */
const UsageStart = ({ category }: UsageStartProps) => {
  const { openPanel } = use(SidebarPanelContext);
  const [, setElements] = useStorage<string>('builder-state.elements.category', ALL_ELEMENTS);
  const [, setSection] = useStorage<string>('builder-state.panelSections.variables', 'variables');
  const [, setVariables] = useStorage<string>('builder-state.variables.tab', 'space');
  const label = LABELS[category];

  const handleOpen = useCallback(() => {
    if (category === 'variables') {
      setSection('variables');
      setVariables('style');
      openPanel('variables');

      return;
    }

    setElements(category === 'components' ? COMPONENTS : 'provider');
    openPanel('elements');
  }, [category, openPanel, setElements, setSection, setVariables]);

  if (!label) {
    return null;
  }

  return (
    <Button size="xs" intent="secondary" onClick={handleOpen}>
      {label}
    </Button>
  );
};

export default UsageStart;
