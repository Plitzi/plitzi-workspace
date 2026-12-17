import clsx from 'clsx';
import { useState } from 'react';

import { frameFeaturesOf } from '@plitzi/sdk-shared/frames';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';

import { embeddableSrc } from './embeddableSrc';
import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';
import { ConsentPlaceholder, useConsentGate } from '../ConsentPlaceholder';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { RefObject } from 'react';

export type EmbedProps = {
  ref?: RefObject<HTMLElement>;
  /** The page shown: an `https:` address, or a path of this site. Anything else is not loaded. */
  src?: string;
  /** What the frame shows, in words — what a screen reader announces for it. */
  title?: string;
  loading?: 'lazy' | 'eager';
  /**
   * The features the page inside may use — `autoplay; encrypted-media; fullscreen` for a video player — among
   * `FRAME_FEATURES` alone: one that reaches the visitor (the camera, the location) is never given.
   */
  allow?: string;
  /** Restrictions on the page inside — `allow-scripts allow-same-origin` — or nothing, for none. */
  sandbox?: string;
  referrerPolicy?: 'no-referrer' | 'origin' | 'strict-origin-when-cross-origin' | 'no-referrer-when-downgrade';
  /**
   * The kind of cookie what it loads sets — `marketing` for a video player or a map, `analytics`, `preferences` — so it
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

const Embed = ({
  ref,
  src = '',
  title = '',
  loading = 'lazy',
  allow = '',
  sandbox,
  referrerPolicy = 'strict-origin-when-cross-origin',
  consent = '',
  consentMessage = '',
  consentAction = '',
  className = ''
}: EmbedProps) => {
  const {
    settings: { previewMode }
  } = usePlitzi();
  const {
    visible,
    definition: { styleSelectors }
  } = useElement();
  const gate = useConsentGate(consent);
  // Hidden, it loads nothing — a frame hidden in CSS is loaded whatever its `loading`, so a player behind a poster loaded
  // on every visit (a run's YouTube, autoplay); shown once, it keeps its page, as a video paused by hiding it would
  // lose its place. In the builder every frame shows what it holds.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) {
    setShown(true);
  }

  const address = embeddableSrc(src);
  const allowed = frameFeaturesOf(allow).kept.join('; ');
  const frame = {
    src: shown || !previewMode ? address : undefined,
    title,
    loading,
    referrerPolicy,
    ...(allowed ? { allow: allowed } : {}),
    ...(sandbox === undefined ? {} : { sandbox })
  };

  // In the builder the page inside would take every click; the element is selected through a cover over it.
  if (!previewMode) {
    return (
      <RootElement ref={ref} className={clsx('plitzi-component__embed embed--edit-mode', className)}>
        {address && <iframe {...frame} />}
        <div className="embed__cover" />
      </RootElement>
    );
  }

  // Waiting for the visitor to allow the cookies it sets: nothing of the other site is asked for until then.
  if (consent && !gate.allowed) {
    return (
      <RootElement ref={ref} className={clsx('plitzi-component__embed embed--waiting-consent', className)}>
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

  return <RootElement tag="iframe" ref={ref} className={clsx('plitzi-component__embed', className)} {...frame} />;
};

export default withElement(Embed);

export { Embed };
