import clsx from 'clsx';
import { use, useCallback } from 'react';

import { InteractionsContext } from '@plitzi/sdk-interactions';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';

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
  autoPlay?: boolean;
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
  const { interactionsManager } = use<InteractionsContextValue>(InteractionsContext);

  // The end of an intro is what a flow waits for: a delay set to the clip's length broke when the clip changed.
  const handleEnded = useCallback(() => {
    void interactionsManager.interactionTrigger(id, 'onVideoEnd', {});
  }, [interactionsManager, id]);

  if (!previewMode) {
    return (
      <RootElement ref={ref} className={clsx('plitzi-component__video video--edit-mode', className)}>
        <video
          src={src}
          poster={poster || undefined}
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
  if (consent && !gate.allowed) {
    return (
      <RootElement ref={ref} className={clsx('plitzi-component__video video--waiting-consent', className)}>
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
      ref={ref}
      className={clsx('plitzi-component__video', className)}
      src={src}
      poster={poster || undefined}
      autoPlay={autoPlay}
      playsInline={playsInline}
      loop={loop}
      muted={muted}
      onEnded={handleEnded}
    />
  );
};

export default withElement(Video);

export { Video };
