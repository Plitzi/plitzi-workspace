import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback } from 'react';

import { SKETCH_OPEN_KEY } from '@pmodules/App/helpers/activeView';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import type { ReactNode } from 'react';

export type SketchLinkProps = { sketchId: string; children: ReactNode; title?: string };

/** The way from the activity to a sketch: the Sketches view opened on it. A deleted one opens the sketches there are. */
const SketchLink = ({ sketchId, children, title = 'Open the sketch' }: SketchLinkProps) => {
  const { openPanel } = use(SidebarPanelContext);
  const [, setOpened] = useStorage<string>(SKETCH_OPEN_KEY, '');

  const handleClick = useCallback(() => {
    setOpened(sketchId);
    openPanel('sketches');
  }, [openPanel, setOpened, sketchId]);

  return (
    <button
      type="button"
      className="hover:text-primary-700 dark:hover:text-primary-300 min-w-0 cursor-pointer text-left break-words hover:underline"
      title={title}
      onClick={handleClick}
    >
      {children}
    </button>
  );
};

export default SketchLink;
