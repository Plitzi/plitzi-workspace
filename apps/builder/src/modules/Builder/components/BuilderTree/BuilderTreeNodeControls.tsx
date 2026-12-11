import { get } from '@plitzi/plitzi-ui/helpers';
import Icon from '@plitzi/plitzi-ui/Icon';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { use, useCallback, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { getBindingsDetails } from '@plitzi/sdk-shared/dataSource';
import { emptyObject } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { COMMENTS_PANEL_ID } from '@pmodules/Comments/panel';

import BuilderElementTools from '../BuilderElementTools';

import type { MouseEvent } from 'react';

export type BuilderTreeNodeControlsProps = {
  id?: string;
  hovered?: boolean;
  selected?: boolean;
};

const BuilderTreeNodeControls = ({ id, hovered, selected }: BuilderTreeNodeControlsProps) => {
  const [element = undefined] = useBuilderStore(`schema.flat.${id}`);
  const { existsPopup, addPopup } = usePopup();
  const { showDialog } = useModal();
  const { builderHandler, builderElementPermissions, builderSetElementVisibility } = use(BuilderContext);
  const { pending, focusOn } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  const comments = id === undefined ? 0 : (pending.get(id) ?? 0);

  const [dataSource = emptyObject] = useBuilderStore('runtime.sources');
  const { canDelete } = useMemo(() => {
    if (!element) {
      return { canDelete: false };
    }

    const {
      definition: { label, parentId, items, initialState }
    } = element;
    const { canDelete = true, canDragDrop = true } = builderElementPermissions(element);

    return {
      label,
      parentId,
      items,
      canDelete,
      canDragDrop,
      isVisible: get(initialState, 'visibility', true)
    };
  }, [element, builderElementPermissions]);
  const isVisible = useMemo(() => {
    if (!element) {
      return false;
    }

    const bindingData = getBindingsDetails(dataSource, element);

    return get(bindingData, 'definition.initialState.visibility', true);
  }, [dataSource, element]);

  // Always on show, like a hidden element's eye: an element that exists only under a flag is one an author has to be
  // able to tell apart at a glance, or the canvas missing it reads as a bug.
  const gate = element?.definition.flag;
  const gateTitle = gate ? `Rendered only while ${gate.name} is ${gate.is ? 'on' : 'off'}` : '';

  const handleClickTools = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (!existsPopup('element-tools')) {
        addPopup('element-tools', <BuilderElementTools />, {
          icon: <i className="fas fa-tools text-base" />,
          title: 'Tools',
          resizeHandles: ['se'],
          width: 350,
          placement: 'floating'
        });
      }
    },
    [existsPopup, addPopup]
  );

  const handleClickVisibility = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (!id) {
        return;
      }

      builderSetElementVisibility(id, !isVisible);
    },
    [builderSetElementVisibility, id, isVisible]
  );

  const handleClickDelete = useCallback(
    async (e: MouseEvent) => {
      e.stopPropagation();
      const response = await showDialog(
        <Modal.Header>
          <h4>Remove element</h4>
        </Modal.Header>,
        <Modal.Body>
          <h4>Do you want to remove this item ?</h4>
        </Modal.Body>,
        undefined,
        { size: 'sm' },
        id
      );

      if (response) {
        builderHandler('schemaRemoveElement', id);
      }
    },
    [builderHandler, id, showDialog]
  );

  const handleClickComments = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (id !== undefined) {
        openPanel(COMMENTS_PANEL_ID);
        focusOn({ elementId: id });
      }
    },
    [focusOn, id, openPanel]
  );

  // Always on show, like a gate's flag: an element with feedback waiting is one the team has to find at a glance.
  const marked = Boolean(gate) || comments > 0;

  return (
    <div
      className={clsx('justify-end gap-2', {
        flex: selected || !isVisible || hovered || marked,
        hidden: !selected && isVisible && !hovered && !marked
      })}
    >
      {comments > 0 && (
        <button
          type="button"
          className="text-primary-700 hover:text-primary-800 dark:text-primary-300 dark:hover:text-primary-200 flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold"
          title={`${comments} open ${comments === 1 ? 'comment' : 'comments'}`}
          aria-label={`${comments} open ${comments === 1 ? 'comment' : 'comments'}`}
          onClick={handleClickComments}
        >
          <i className="fa-regular fa-comment" aria-hidden />
          {comments}
        </button>
      )}
      {gate && <Icon icon="fa-solid fa-flag" title={gateTitle} size="sm" />}
      <Icon
        icon={isVisible ? 'fas fa-eye' : 'fas fa-eye-slash'}
        title={isVisible ? 'Hide' : 'Unhide'}
        size="sm"
        onClick={handleClickVisibility}
      />
      {selected && (
        <>
          <Icon icon="fas fa-tools" title="Tools" onClick={handleClickTools} size="sm" />
          {canDelete && (
            <Icon icon="fas fa-trash" title="Remove" onClick={handleClickDelete} intent="danger" size="sm" />
          )}
        </>
      )}
    </div>
  );
};

export default BuilderTreeNodeControls;
