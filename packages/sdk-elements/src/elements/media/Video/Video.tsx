import clsx from 'clsx';
import { use, useCallback, useEffect, useRef } from 'react';

import { InteractionsContext } from '@plitzi/sdk-interactions';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';
import { useSiteAddress } from '@plitzi/sdk-shared/react';

import { videoOf } from './helpers';
import useReducedMotion from '../../../canvas/useReducedMotion';
import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';
import { ConsentPlaceholder, useConsentGate } from '../ConsentPlaceholder';

import type { InteractionsContextValue } from '@plitzi/sdk-interactions';
import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { RefObject } from 'react';

export type VideoProps = {
  ref?: RefObject<HTMLElement>;
  src?: string;
  /** A picture shown until the video has its first frame: what a slow connection sees instead of an empty box. */
  poster?: string;
  /**
   * Starts on its own, muted, once the page is in the browser. For a visitor who asked for less motion, what
   * `reducedMotion` says.
   */
  autoPlay?: boolean;
  /**
   * What an `autoPlay` video does for a visitor who asked for less motion. `poster`, the default: it stays on its
   * poster with its controls, and `onVideoEnd` runs at once, as the page's animations end at once. `play`: it starts
   * as for anyone — for a video that is the content itself, never a backdrop.
   */
  reducedMotion?: 'poster' | 'play';
  playsInline?: boolean;
  loop?: boolean;
  muted?: boolean;
  /**
   * The kind of cookie what it loads sets — `marketing` for a video served by a site that tracks who watches, `analytics`, `preferences` — so it
   * waits for the visitor to allow it (the site's `cookieConsent`), showing what it waits for and a button that allows
   * it. Empty, it loads at once: a page of this site, or one that sets no cookies.
   */
  consent?: OptionalConsentCategory | '';
  /** What it says while it waits; empty, the platform's words for the category. */
  consentMessage?: string;
  /** The words of the button that allows it; empty, "Allow and show". */
  consentAction?: string;
  className?: string;
};

const Video = ({
  ref,
  src,
  poster = '',
  autoPlay = false,
  reducedMotion = 'poster',
  playsInline = false,
  loop = false,
  muted = true,
  consent = '',
  consentMessage = '',
  consentAction = '',
  className = ''
}: VideoProps) => {
  const {
    settings: { previewMode }
  } = usePlitzi();
  const {
    id,
    definition: { styleSelectors }
  } = useElement();
  const gate = useConsentGate(consent);
  const address = useSiteAddress(src ?? '');
  const posterAddress = useSiteAddress(poster);
  const { interactionsManager } = use<InteractionsContextValue>(InteractionsContext);
  const held = useReducedMotion() && reducedMotion === 'poster';
  const ownRef = useRef<HTMLElement | null>(null);
  const nodeRef = ref ?? ownRef;
  const waiting = consent !== '' && !gate.allowed;

  // The end of an intro is what a flow waits for: a delay set to the clip's length broke when the clip changed.
  const handleEnded = useCallback(() => {
    void interactionsManager.interactionTrigger(id, 'onVideoEnd', {});
  }, [interactionsManager, id]);

  // Started here rather than by its markup's `autoplay`, which the browser obeys as it reads the page — before
  // anything could ask what the visitor prefers. A visitor who asked for less motion is shown it still (unless
  // `reducedMotion: 'play'`), and what waited for its end goes on: a flow chained to `onVideoEnd` would otherwise keep
  // them watching the whole clip.
  useEffect(() => {
    const video = videoOf(nodeRef.current);
    if (!previewMode || !autoPlay || waiting || !video) {
      return;
    }

    if (held) {
      video.pause();
      void interactionsManager.interactionTrigger(id, 'onVideoEnd', {});

      return;
    }

    // Refused only where the browser blocks a start it was not given (a video with sound): what the attribute met too.
    video.play().catch(() => undefined);
  }, [nodeRef, previewMode, autoPlay, waiting, held, interactionsManager, id, src]);

  if (!previewMode) {
    return (
      <RootElement ref={nodeRef} className={clsx('plitzi-component__video video--edit-mode', className)}>
        <video
          src={address || undefined}
          poster={posterAddress || undefined}
          autoPlay={autoPlay}
          playsInline={playsInline}
          loop={loop}
          muted={muted}
        >
          <track kind="captions" />
        </video>
      </RootElement>
    );
  }

  // Waiting for the visitor to allow the cookies it sets: the video is not asked for until then.
  if (waiting) {
    return (
      <RootElement ref={nodeRef} className={clsx('plitzi-component__video video--waiting-consent', className)}>
        <ConsentPlaceholder
          category={consent}
          message={consentMessage}
          action={consentAction}
          className={styleSelectors.consent}
          onGrant={gate.grant}
        />
      </RootElement>
    );
  }

  return (
    <RootElement
      tag="video"
      draggable={false}
      ref={nodeRef}
      className={clsx('plitzi-component__video', className)}
      src={address || undefined}
      poster={posterAddress || undefined}
      controls={autoPlay && held ? true : undefined}
      playsInline={playsInline}
      loop={loop}
      muted={muted}
      onEnded={handleEnded}
    />
  );
};

export default withElement(Video);

export { Video };
