import clsx from 'clsx';
import { useEffect } from 'react';

import { usePlitzi } from '@plitzi/sdk-shared/hooks';
import { useRenderSettings } from '@plitzi/sdk-shared/store';

import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';

import type { RefObject } from 'react';

export type NotFoundProps = {
  ref?: RefObject<HTMLElement | null>;
  className?: string;
};

/** Each type said once a page: a list of a hundred of them is one plugin missing, not a hundred problems. */
const said = new Set<string>();

/**
 * How long it must stay before it is said. A published page draws it for a moment where a plugin of its CDN will be —
 * until the space's plugins are known — and the plugin then takes its place: said at once, every such page warned of a
 * plugin it was drawing (Kinetic's sunrise on dev).
 */
export const NOT_FOUND_SAID_AFTER_MS = 5000;

/**
 * What draws an element whose type nothing registered draws — a plugin not installed, or not loaded. On a live page it
 * draws nothing, so a visitor sees no broken box; it says so in the console, or the element is simply gone and nothing
 * says why (Meridian's globe in the builder's preview).
 */
const NotFound = ({ ref, className = '' }: NotFoundProps) => {
  const {
    id,
    definition: { label, type }
  } = useElement();
  const {
    settings: { previewMode }
  } = usePlitzi();
  const { isHydrating } = useRenderSettings();
  useEffect(() => {
    const timer = setTimeout(() => {
      if (said.has(type)) {
        return;
      }

      said.add(type);
      console.warn(
        type
          ? `Plitzi: the element "${id}" is a "${type}", which no component and no plugin of this page draws, so it shows nothing. Install the plugin that declares "${type}" on the space, or give the element a type that exists.`
          : `Plitzi: the element "${id}" has no type, so nothing draws it. Give it the type of an element or of a plugin of the space.`
      );
    }, NOT_FOUND_SAID_AFTER_MS);

    return () => clearTimeout(timer);
  }, [id, type]);

  if (typeof window === 'undefined' || previewMode || isHydrating) {
    return undefined;
  }

  return (
    <RootElement ref={ref} className={clsx('plitzi-component__not-found', className)}>
      <span>
        {label && (
          <>
            Component <b>{label}</b> Not Found
          </>
        )}
        {!label && 'Component Not Found'}
      </span>
    </RootElement>
  );
};

export default withElement(NotFound);

export { NotFound };
