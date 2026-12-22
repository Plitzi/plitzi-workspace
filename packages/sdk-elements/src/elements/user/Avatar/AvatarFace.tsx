import clsx from 'clsx';
import { useCallback, useState } from 'react';

import { useSiteAddress } from '@plitzi/sdk-shared/react';

import { hueOf, initialsOf } from './faces';

import type { CSSProperties } from 'react';

export type AvatarFaceProps = {
  src?: string;
  name?: string;
  /** The class of its picture — the avatar element's `image` slot. */
  imageClassName?: string;
};

/**
 * A person's face inside an avatar's box: their picture, their initials when there is none or it does not load, and a
 * person's outline when there is not even a name. Never read itself: the box around it says who it is.
 */
const AvatarFace = ({ src = '', name = '', imageClassName }: AvatarFaceProps) => {
  const [failed, setFailed] = useState<string | undefined>(undefined);
  const address = useSiteAddress(src);
  const initials = initialsOf(name);
  // A picture that failed before the page hydrated fired its `error` with nobody listening: it is read off the node.
  const seen = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0 && src) {
        setFailed(src);
      }
    },
    [src]
  );

  if (src && failed !== src) {
    return (
      <img
        ref={seen}
        className={clsx('plitzi-component__avatar-image', imageClassName)}
        src={address}
        alt=""
        draggable={false}
        onError={() => setFailed(src)}
      />
    );
  }

  if (initials) {
    return <span className="plitzi-component__avatar-initials">{initials}</span>;
  }

  return (
    <svg className="plitzi-component__avatar-outline" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.5-8 5.5V21h16v-1.5c0-3-3.6-5.5-8-5.5Z" />
    </svg>
  );
};

/** The custom property a box carries its name's hue in, which the stylesheet colours it from. */
export const avatarHue = (name: string): CSSProperties => {
  const style: CSSProperties & Record<'--plitzi-avatar-hue', number> = { '--plitzi-avatar-hue': hueOf(name) };

  return style;
};

export default AvatarFace;
