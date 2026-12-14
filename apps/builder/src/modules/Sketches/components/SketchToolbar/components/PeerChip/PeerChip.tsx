import { useCallback } from 'react';

import type { SketchPeer } from '../../../../hooks/useSketchPresence';

export type PeerChipProps = {
  peer: SketchPeer;
  following: boolean;
  onFollow: (instanceId: string) => void;
};

/** Someone else in the sketch, by their initial in their colour: pressed, the view follows theirs; again, it stops. */
const PeerChip = ({ peer, following, onFollow }: PeerChipProps) => {
  const handleClick = useCallback(() => onFollow(peer.instanceId), [onFollow, peer.instanceId]);

  return (
    <button
      type="button"
      aria-pressed={following}
      aria-label={following ? `Stop following ${peer.name}` : `Follow ${peer.name}`}
      title={following ? `Following ${peer.name}` : `Follow ${peer.name}`}
      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold text-white outline-offset-2 outline-sky-500 aria-pressed:outline-2"
      style={{ background: peer.color }}
      onClick={handleClick}
    >
      {peer.name.slice(0, 1).toUpperCase()}
    </button>
  );
};

export default PeerChip;
