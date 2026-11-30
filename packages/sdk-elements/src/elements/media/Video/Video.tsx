import clsx from 'clsx';

import { usePlitzi } from '@plitzi/sdk-shared/hooks';

import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';
import { ConsentPlaceholder, useConsentGate } from '../ConsentPlaceholder';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { RefObject } from 'react';

export type VideoProps = {
  ref?: RefObject<HTMLElement>;
  src?: string;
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
    definition: { styleSelectors }
  } = useElement();
  const gate = useConsentGate(consent);

  if (!previewMode) {
    return (
      <RootElement ref={ref} className={clsx('plitzi-component__video video--edit-mode', className)}>
        <video src={src} autoPlay={autoPlay} playsInline={playsInline} loop={loop} muted={muted}>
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
      autoPlay={autoPlay}
      playsInline={playsInline}
      loop={loop}
      muted={muted}
    />
  );
};

export default withElement(Video);

export { Video };
