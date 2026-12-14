import { useEffect, useState } from 'react';

import { momentAge } from '../../../../helpers/moments';

import type { ShownMoment } from '../../../../hooks/useSketchPresence';

export type MomentsLayerProps = {
  moments: readonly ShownMoment[];
  zoom: number;
};

/** The laser's red: what a pointer that shows something is, whoever holds it. */
const LASER = '#ef4444';

/**
 * The moments on the sketch, drawn where they happened at the screen's size whatever the zoom: the laser's trail
 * fading behind it, words said at a cursor in a bubble with who said them, reactions rising as they fade.
 */
const MomentsLayer = ({ moments, zoom }: MomentsLayerProps) => {
  const [now, setNow] = useState(() => Date.now());

  // Drawn each frame while anything is alive, to fade it; nothing runs when nothing is.
  useEffect(() => {
    if (moments.length === 0) {
      return undefined;
    }

    let frame = requestAnimationFrame(function tick() {
      setNow(Date.now());
      frame = requestAnimationFrame(tick);
    });

    return () => cancelAnimationFrame(frame);
  }, [moments.length]);

  return (
    <div aria-hidden className="pointer-events-none! absolute top-0 left-0">
      {moments.map(moment => {
        const age = momentAge(moment, now);
        if (moment.kind === 'laser') {
          const size = 10 / zoom;

          return (
            <span
              key={moment.id}
              className="absolute rounded-full"
              style={{
                left: moment.x - size / 2,
                top: moment.y - size / 2,
                width: size,
                height: size,
                background: moment.instanceId === 'me' ? LASER : (moment.color ?? LASER),
                boxShadow: `0 0 ${String(12 / zoom)}px ${moment.instanceId === 'me' ? LASER : (moment.color ?? LASER)}`,
                opacity: 1 - age
              }}
            />
          );
        }

        if (moment.kind === 'react') {
          return (
            <span
              key={moment.id}
              className="absolute"
              style={{
                left: moment.x,
                top: moment.y,
                fontSize: 36 / zoom,
                transform: `translate(-50%, ${String(-50 - age * 120)}%)`,
                opacity: 1 - age * age
              }}
            >
              {moment.text}
            </span>
          );
        }

        return (
          <div
            key={moment.id}
            className="absolute origin-bottom-left"
            style={{
              left: moment.x,
              top: moment.y,
              transform: `translateY(-100%) scale(${String(1 / zoom)})`,
              opacity: age > 0.85 ? (1 - age) / 0.15 : 1
            }}
          >
            <div
              className="w-max max-w-64 rounded-2xl rounded-bl-sm px-3 py-1.5 text-sm text-white shadow-md"
              style={{ background: moment.color ?? 'var(--color-primary-500, #6366f1)' }}
            >
              {moment.name && <span className="block text-[10px] font-semibold opacity-80">{moment.name}</span>}
              {moment.text}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default MomentsLayer;
