import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { memo, useCallback, use, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { activatePanel } from '@pmodules/App/components/SidebarPanelOpener/helpers';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import useSaveAsComponent from '@pmodules/Components/useSaveAsComponent';
import { withModifier } from '@pmodules/Keyboard';

import OverlayButton from './OverlayButton';
import { REUSE } from '../../helpers/reuse';
import useDuplicate from '../../hooks/useDuplicate';
import useSaveAsSnippet from '../../hooks/useSaveAsSnippet';
import { ELEMENT_TOOLS_PANEL_ID } from '../../panel';

import type { Element } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type OverlayButtonContainerProps = {
  id?: string;
  element: Element;
  onHoverRemove?: (hoverRemove: boolean) => void;
};

const OverlayButtonContainer = ({ id = '', element, onHoverRemove }: OverlayButtonContainerProps) => {
  const [[elementSelected, setSelected, setHovered]] = useBuilderStore([
    'elementSelected',
    'setSelected',
    'setHovered'
  ]);
  const { popupManager } = usePopup();
  const { openPopover, writable } = use(CommentsContext);
  const { builderHandler, builderElementPermissions } = use(BuilderContext);
  const {
    definition: { items }
  } = element;

  const componentConfig = useMemo(() => builderElementPermissions(element), [element, builderElementPermissions]);

  const { canDelete = true, canSnippet = true } = componentConfig;

  const handleClickComment = useCallback(
    (e: MouseEvent) => {
      // The canvas under it would take the click as selecting what is beneath.
      e.stopPropagation();
      if (id !== elementSelected) {
        setSelected(id);
      }

      openPopover(id);
    },
    [elementSelected, id, openPopover, setSelected]
  );

  const handleMouseRemoveEnter = useCallback(() => onHoverRemove?.(true), [onHoverRemove]);

  const handleMouseRemoveLeave = useCallback(() => onHoverRemove?.(false), [onHoverRemove]);

  const handleClickRemove = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (id === elementSelected) {
        setSelected(undefined);
      }

      builderHandler('schemaRemoveElement', id);
    },
    [builderHandler, id, elementSelected, setSelected]
  );

  const handleClickProperties = useCallback(() => activatePanel(popupManager, ELEMENT_TOOLS_PANEL_ID), [popupManager]);

  const { canDuplicate, duplicate } = useDuplicate();
  const handleClickDuplicate = useCallback(
    (e: MouseEvent) => {
      // The canvas under it would take the click as selecting the original again.
      e.stopPropagation();
      duplicate(id);
    },
    [duplicate, id]
  );

  const saveAsSnippet = useSaveAsSnippet();
  const handleClickAsSnippet = useCallback(() => void saveAsSnippet(element), [saveAsSnippet, element]);

  const saveAsComponent = useSaveAsComponent();
  const handleClickAsComponent = useCallback(() => void saveAsComponent(element), [saveAsComponent, element]);

  const handleMouseEnter = useCallback(() => setHovered(undefined), [setHovered]);

  return (
    <div className="overlay__actions" onMouseEnter={handleMouseEnter}>
      <OverlayButton title="Tools" onClick={handleClickProperties}>
        <i className="fa-solid fa-sliders" />
      </OverlayButton>
      {writable && (
        <OverlayButton title="Add a comment" onClick={handleClickComment}>
          <i className="fa-regular fa-comment" />
        </OverlayButton>
      )}
      {canDuplicate(id) && (
        <OverlayButton title={`Duplicate (${withModifier('D')})`} onClick={handleClickDuplicate}>
          <i className="fa-regular fa-clone" />
        </OverlayButton>
      )}
      {!!items && canSnippet && (
        <OverlayButton title={`Save as snippet: ${REUSE.snippet.hint}`} onClick={handleClickAsSnippet}>
          <i className={REUSE.snippet.icon} />
        </OverlayButton>
      )}
      {canDelete && !!element.definition.parentId && (
        <OverlayButton title={`Save as component: ${REUSE.component.hint}`} onClick={handleClickAsComponent}>
          <i className={REUSE.component.icon} />
        </OverlayButton>
      )}
      {canDelete && (
        <OverlayButton
          title="Delete"
          onMouseEnter={handleMouseRemoveEnter}
          onMouseLeave={handleMouseRemoveLeave}
          onClick={handleClickRemove}
        >
          <i className="fa-regular fa-trash-can" />
        </OverlayButton>
      )}
    </div>
  );
};

export default memo(OverlayButtonContainer);
