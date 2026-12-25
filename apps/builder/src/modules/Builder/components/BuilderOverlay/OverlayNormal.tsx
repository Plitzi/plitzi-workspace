import ContentEditable from '@plitzi/plitzi-ui/ContentEditable';
import clsx from 'clsx';
import { produce } from 'immer';
import { useCallback, use, useEffect, useMemo, useRef, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { get, set } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { makeSelector } from '@plitzi/sdk-style';

import { BAR_MAX_WIDTH, barPlacement } from './barPlacement';
import OverlayButtonContainer from './OverlayButtonContainer';
import OverlayButtonResize from './OverlayButtonResize';
import OverlaySpacing from './OverlaySpacing';

import type { OverlayRect } from './BuilderOverlayHelper';
import type { DisplayMode, Element } from '@plitzi/sdk-shared';
import type { RefObject } from 'react';

export type OverlayNormalProps = {
  ref: RefObject<HTMLDivElement | null>;
  id?: string;
  element?: Element;
  refIframe?: RefObject<HTMLIFrameElement | null>;
  elementDOM?: HTMLElement | null;
  hideActions?: boolean;
  displayMode?: DisplayMode;
  container?: OverlayRect;
  mode?: 'hover' | 'select';
  isCollaborator?: boolean;
  color?: string;
  collaboratorName?: string;
};

const OverlayNormal = ({
  ref,
  id = '',
  element,
  refIframe,
  elementDOM,
  hideActions = false,
  displayMode = 'desktop',
  container,
  mode = 'hover',
  isCollaborator = false,
  color,
  collaboratorName = ''
}: OverlayNormalProps) => {
  const [[mine, style, selector, styleSelector, styleVariant, styleState, styleAncestor]] = useBuilderStore([
    'elementSelected',
    'style',
    'selector',
    'styleSelector',
    'styleVariant',
    'styleState',
    'styleAncestor'
  ]);
  const [hoverRemove, setHoverRemove] = useState(false);
  const { builderElementPermissions, builderHandler } = use(BuilderContext);
  const styleRef = useRef(style);
  styleRef.current = style;

  const isVisible = useMemo(() => {
    const visibility = get(element, 'definition.initialState.visibility', true) as boolean | string;

    return visibility || visibility === 'true';
  }, [element]);
  const componentConfig = useMemo(
    () => (element ? builderElementPermissions(element) : {}),
    [element, builderElementPermissions]
  );
  const { canMove = true } = componentConfig;

  const handleDragStart = useCallback(
    (e: DragEvent | React.DragEvent) => {
      if (!element) {
        return;
      }

      const {
        definition: { parentId, type }
      } = element;
      const clientRect = (e as React.DragEvent).currentTarget.getBoundingClientRect();
      const offsetX = e.clientX - clientRect.left;
      const offsetY = e.clientY - clientRect.top + 10;
      e.stopPropagation();
      (e as React.DragEvent).dataTransfer.setDragImage((e as React.DragEvent).currentTarget, offsetX, offsetY);
      (e as React.DragEvent).dataTransfer.setData(`move##${type}`, JSON.stringify({ id, parentId, element }));
    },
    [id, element]
  );

  const handleOnChangeSize = useCallback(
    (width: number, height: number, finalUpdate = false) => {
      if (!finalUpdate || !element || mode !== 'select') {
        return;
      }

      if (!selector) {
        const newSelector = makeSelector(element.definition.type);
        builderHandler(
          'schemaUpdateElement',
          produce(element, draft => {
            set(draft, 'definition.styleSelectors.base', newSelector);
          })
        );
        builderHandler(
          'styleAddSelector',
          displayMode,
          newSelector,
          'class',
          undefined,
          { width: `${width}px`, height: `${height}px` },
          { styleSelector: 'base' }
        );
      } else {
        const values = get(
          styleRef.current,
          `platform.${displayMode}.${selector}.attributes.${styleSelector}.default`,
          {}
        );
        builderHandler(
          'styleUpdateSelector',
          displayMode,
          selector,
          undefined,
          { ...values, width: `${width}px`, height: `${height}px` },
          { styleSelector, styleVariant, styleState, styleAncestor }
        );
      }
    },
    [element, mode, selector, builderHandler, displayMode, styleSelector, styleVariant, styleState, styleAncestor]
  );

  const handleChange = useCallback(
    (value: string) => {
      if (element && value !== element.definition.label) {
        builderHandler('schemaUpdateElement', {
          ...element,
          definition: { ...element.definition, label: value }
        });
      }
    },
    [builderHandler, element]
  );

  useEffect(() => {
    if (!canMove || !elementDOM || mode !== 'select') {
      return;
    }

    elementDOM.addEventListener('dragstart', handleDragStart);
    elementDOM.setAttribute('draggable', 'true');

    return () => {
      elementDOM.removeEventListener('dragstart', handleDragStart);
      elementDOM.setAttribute('draggable', 'false');
    };
  }, [canMove, elementDOM, handleDragStart, mode]);

  if (!element || !container) {
    return <div ref={ref} />;
  }

  const {
    definition: { label, items }
  } = element;
  const bar = barPlacement(container);
  const shownWidth = container.width * container.scale;

  return (
    <div
      ref={ref}
      className={clsx('builder__overlay', {
        'overlay--red': hoverRemove,
        'overlay--blue': !hoverRemove,
        'overlay--empty': items && items.length === 0
      })}
      style={{ outlineColor: color }}
    >
      <OverlaySpacing
        id={id}
        hoverRemove={hoverRemove}
        hasItems={!!items}
        elementDOM={elementDOM}
        refIframe={refIframe}
      />
      {!hideActions && (
        <div
          className={`overlay__bar bar--${bar.side}`}
          style={{ left: `${-2 / container.scale - bar.shift}px`, maxWidth: BAR_MAX_WIDTH }}
        >
          <div className="overlay__element-name" title={label}>
            <i className={isVisible ? 'fas fa-eye' : 'fas fa-eye-slash'} />
            <ContentEditable
              className="name-editable-container"
              value={label}
              myWindow={refIframe?.current?.contentWindow}
              onChange={handleChange}
              openMode="doubleClick"
            />
            <span className="overlay__size">
              {container.rounded.width} × {container.rounded.height}
            </span>
          </div>
          <OverlayButtonContainer onHoverRemove={setHoverRemove} id={id} element={element} />
        </div>
      )}
      {isCollaborator && collaboratorName && (
        <div
          className={clsx('overlay__collaborator-name', {
            'collaborator-name--bottom': container.y * container.scale < 30,
            // Picked by both: one's own bar is over it, so their name goes under it.
            'collaborator-name--under': mine === id && bar.side === 'above',
            'collaborator-name--xs': shownWidth < 70
          })}
          style={{ backgroundColor: color }}
          title={collaboratorName}
        >
          {shownWidth >= 70 && <i className="fa-solid fa-user" />}
          {collaboratorName}
        </div>
      )}
      {mode === 'select' && canMove && !hideActions && elementDOM && (
        <>
          <OverlayButtonResize
            width={container.rounded.width}
            height={container.rounded.height}
            elementDOM={elementDOM}
            refIframe={refIframe}
            resizeHandle="nw"
            onChange={handleOnChangeSize}
          />
          <OverlayButtonResize
            width={container.rounded.width}
            height={container.rounded.height}
            elementDOM={elementDOM}
            refIframe={refIframe}
            resizeHandle="ne"
            onChange={handleOnChangeSize}
          />
          <OverlayButtonResize
            width={container.rounded.width}
            height={container.rounded.height}
            elementDOM={elementDOM}
            refIframe={refIframe}
            resizeHandle="sw"
            onChange={handleOnChangeSize}
          />
          <OverlayButtonResize
            width={container.rounded.width}
            height={container.rounded.height}
            elementDOM={elementDOM}
            refIframe={refIframe}
            resizeHandle="se"
            onChange={handleOnChangeSize}
          />
        </>
      )}
    </div>
  );
};

export default OverlayNormal;
