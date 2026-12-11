import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { memo, useCallback, use, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import useSaveAsComponent from '@pmodules/Components/useSaveAsComponent';

import OverlayButton from './OverlayButton';
import { REUSE } from '../../helpers/reuse';
import useSaveAsSnippet from '../../hooks/useSaveAsSnippet';
import BuilderElementTools from '../BuilderElementTools';

import type { OverlayRect } from './BuilderOverlayHelper';
import type { Element } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type OverlayButtonContainerProps = {
  id?: string;
  element: Element;
  container?: OverlayRect;
  width?: number;
  hoverRemove?: boolean;
  zoom?: number;
  onHoverRemove?: (hoverRemove: boolean) => void;
};

const OverlayButtonContainer = ({
  id = '',
  element,
  container,
  width = 250,
  hoverRemove = false,
  zoom = 1,
  onHoverRemove
}: OverlayButtonContainerProps) => {
  const [[elementSelected, setSelected, setHovered]] = useBuilderStore([
    'elementSelected',
    'setSelected',
    'setHovered'
  ]);
  const { existsPopup, addPopup } = usePopup();
  const { openPopover, writable } = use(CommentsContext);
  const { builderHandler, builderElementPermissions, mode } = use(BuilderContext);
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

  const handleClickProperties = useCallback(() => {
    if (!existsPopup('element-tools')) {
      addPopup('element-tools', <BuilderElementTools />, {
        icon: <i className="fas fa-tools text-base" />,
        title: 'Tools',
        resizeHandles: ['se'],
        width: 350,
        allowLeftSide: mode === 'normal',
        allowRightSide: mode === 'normal',
        placement: mode === 'normal' ? 'floating' : 'right'
      });
    }
  }, [addPopup, existsPopup, mode]);

  const saveAsSnippet = useSaveAsSnippet();
  const handleClickAsSnippet = useCallback(() => void saveAsSnippet(element), [saveAsSnippet, element]);

  const saveAsComponent = useSaveAsComponent();
  const handleClickAsComponent = useCallback(() => void saveAsComponent(element), [saveAsComponent, element]);

  const handleMouseEnter = useCallback(() => setHovered(undefined), [setHovered]);

  const actionsPosition = useMemo(() => {
    if (!container) {
      return 'bottom';
    }

    const { width: containerWidth, height, x, y, innerHeight, innerWidth } = container;
    // Inside
    if (y + height + 40 > innerHeight && y < 40 && containerWidth > width) {
      return 'bottom-inside';
    }

    // Top
    if (y + height + 40 > innerHeight) {
      if (containerWidth < width && innerWidth - x - containerWidth < width) {
        return 'top-right';
      }

      if (containerWidth < width && x + containerWidth < width) {
        return 'top-left';
      }

      return 'top';
    }

    // Bottom
    if (x - containerWidth / 2 < 0 && width > containerWidth) {
      return 'bottom-left';
    }

    if (x + containerWidth / 2 + width / 2 > innerWidth && width > containerWidth) {
      return 'bottom-right';
    }

    return 'bottom';
  }, [container, width]);

  const containerStyles = useMemo(() => {
    let transformOrigin = '';
    switch (actionsPosition) {
      case 'top':
        transformOrigin = 'bottom';
        break;

      case 'top-left':
        return { transform: `scale(${1 / zoom})`, transformOrigin: 'bottom left' };

      case 'top-right':
        return { transform: `scale(${1 / zoom})`, transformOrigin: 'bottom right' };

      case 'bottom':
        transformOrigin = 'top';
        break;

      case 'bottom-left':
        return { transform: `scale(${1 / zoom})`, transformOrigin: 'top left' };

      case 'bottom-right':
        return { transform: `scale(${1 / zoom})`, transformOrigin: 'top right' };

      case 'bottom-inside':
      default:
    }

    return { transform: `translateX(-50%) scale(${1 / zoom})`, transformOrigin };
  }, [actionsPosition, zoom]);

  return (
    <div
      className={clsx('overlay__button-container', {
        'button-container--bottom-inside': actionsPosition === 'bottom-inside',
        'button-container--top': actionsPosition === 'top',
        'button-container--top-right': actionsPosition === 'top-right',
        'button-container--top-left': actionsPosition === 'top-left',
        'button-container--bottom-right': actionsPosition === 'bottom-right',
        'button-container--bottom-left': actionsPosition === 'bottom-left',
        'button-container--bottom': actionsPosition === 'bottom'
      })}
      style={containerStyles}
      onMouseEnter={handleMouseEnter}
    >
      <OverlayButton title="Tools" isRemoving={hoverRemove} onClick={handleClickProperties}>
        <i className="fas fa-tools" />
      </OverlayButton>
      {writable && (
        <OverlayButton title="Comment on it" isRemoving={hoverRemove} onClick={handleClickComment}>
          <i className="fa-regular fa-comment" />
        </OverlayButton>
      )}
      {!!items && canSnippet && (
        <OverlayButton
          title={`Save as snippet: ${REUSE.snippet.hint}`}
          isRemoving={hoverRemove}
          onClick={handleClickAsSnippet}
        >
          <i className={REUSE.snippet.icon} />
        </OverlayButton>
      )}
      {canDelete && !!element.definition.parentId && (
        <OverlayButton
          title={`Save as component: ${REUSE.component.hint}`}
          isRemoving={hoverRemove}
          onClick={handleClickAsComponent}
        >
          <i className={REUSE.component.icon} />
        </OverlayButton>
      )}
      {canDelete && (
        <OverlayButton
          title="Remove"
          isRemoving
          onMouseEnter={handleMouseRemoveEnter}
          onMouseLeave={handleMouseRemoveLeave}
          onClick={handleClickRemove}
        >
          <i className="fas fa-trash-alt" />
        </OverlayButton>
      )}
    </div>
  );
};

export default memo(OverlayButtonContainer);
