import { throttle } from '@plitzi/plitzi-ui/helpers';
import { use, useCallback, useEffect, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { processContainer } from '@pmodules/Builder/components/BuilderOverlay/BuilderOverlayHelper';
import { chainOf } from '@pmodules/Builder/helpers/elementChain';
import useRevealElement from '@pmodules/Builder/hooks/useRevealElement';

import CommentsContext from '../../CommentsContext';
import { COMMENTS_PANEL_ID } from '../../panel';
import CommentPin from './components/CommentPin';
import { samePlaces } from '../../helpers';

import type { PlacedPin } from '../../helpers';
import type { RefObject } from 'react';

export type CommentPinsProps = {
  refIframe: RefObject<HTMLIFrameElement | null>;
  baseElementId: string;
  zoom?: number;
};

/** How often the pins follow the page as it scrolls, resizes or changes: often enough to stay on their elements. */
const FOLLOW_MS = 80;

/**
 * A pin on each element of the page shown that has threads still waiting, at its top right corner, with how many. Each
 * follows its element as the page scrolls, resizes or changes; pressed, it selects the element and brings its threads
 * into the Comments panel. Hidden when the person hides the pins.
 */
const CommentPins = ({ refIframe, baseElementId, zoom = 1 }: CommentPinsProps) => {
  const [flat] = useBuilderStore('schema.flat');
  const { pending, pinsShown, focusOn } = use(CommentsContext);
  const { openPanel } = use(SidebarPanelContext);
  const revealElement = useRevealElement();
  const [placed, setPlaced] = useState<PlacedPin[]>([]);

  const measure = useCallback(() => {
    const doc = refIframe.current?.contentWindow?.document;
    if (!doc || !pinsShown) {
      setPlaced([]);

      return;
    }

    const next = [...pending].flatMap(([elementId, count]) => {
      const dom = doc.querySelector<HTMLElement>(`[data-id="${elementId}"][data-root-id="${baseElementId}"]`);
      const box = dom ? processContainer(dom, refIframe.current, zoom) : undefined;

      return box && box.width > 0 ? [{ elementId, count, x: box.x + box.width, y: Math.max(box.y, 12) }] : [];
    });
    // The pins are in the page they watch: a render that moved nothing must not tell the observers it did.
    setPlaced(previous => (samePlaces(previous, next) ? previous : next));
  }, [baseElementId, pending, pinsShown, refIframe, zoom]);

  const follow = useMemo(() => throttle(measure, FOLLOW_MS), [measure]);

  useEffect(() => {
    measure();
    const win = refIframe.current?.contentWindow;
    const body = win?.document.body;
    if (!win || !body) {
      return undefined;
    }

    const resizes = new ResizeObserver(follow);
    resizes.observe(body);
    const mutations = new MutationObserver(follow);
    mutations.observe(body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    win.document.addEventListener('scroll', follow, true);
    win.addEventListener('resize', follow);

    return () => {
      resizes.disconnect();
      mutations.disconnect();
      win.document.removeEventListener('scroll', follow, true);
      win.removeEventListener('resize', follow);
    };
  }, [follow, measure, refIframe]);

  const handleOpen = useCallback(
    (elementId: string) => {
      revealElement({ id: elementId, ...chainOf(flat, elementId) });
      openPanel(COMMENTS_PANEL_ID);
      focusOn({ elementId });
    },
    [flat, focusOn, openPanel, revealElement]
  );

  return (
    <>
      {placed.map(pin => (
        <CommentPin key={pin.elementId} {...pin} onOpen={handleOpen} />
      ))}
    </>
  );
};

export default CommentPins;
