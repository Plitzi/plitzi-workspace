import { useCallback } from 'react';

import type { SketchBox } from '@plitzi/sdk-shared/sketch';

export type PlayHotspotProps = {
  box: SketchBox;
  label: string;
  to: string;
  onGo: (pageId: string) => void;
};

/** What leads somewhere on a page being played: pressed, the flow goes to its page. */
const PlayHotspot = ({ box, label, to, onGo }: PlayHotspotProps) => {
  const handleClick = useCallback(() => onGo(to), [onGo, to]);

  return (
    <button
      type="button"
      aria-label={label}
      className="absolute cursor-pointer rounded-sm hover:bg-sky-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
      onClick={handleClick}
    />
  );
};

export default PlayHotspot;
