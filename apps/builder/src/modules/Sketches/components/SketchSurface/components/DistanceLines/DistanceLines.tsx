import type { SketchDistance } from '../../../../helpers/distances';

export type DistanceLinesProps = {
  distances: readonly SketchDistance[];
  zoom: number;
};

/** How far what is selected is from its neighbours, with ⌥ held: a red line each side, its pixels on it. */
const DistanceLines = ({ distances, zoom }: DistanceLinesProps) => (
  <>
    {distances.map(distance => {
      const along = distance.axis === 'x';
      const middle = (distance.from + distance.to) / 2;

      return (
        <div key={`${distance.axis}:${String(distance.from)}:${String(distance.to)}`} aria-hidden>
          <div
            className="pointer-events-none absolute bg-red-500"
            style={
              along
                ? { left: distance.from, top: distance.at, width: distance.value, height: 1 / zoom }
                : { top: distance.from, left: distance.at, height: distance.value, width: 1 / zoom }
            }
          />
          <span
            className="pointer-events-none absolute rounded bg-red-500 px-1 text-[11px] leading-4 font-medium text-white tabular-nums"
            style={{
              left: along ? middle : distance.at,
              top: along ? distance.at : middle,
              transform: `translate(-50%, -50%) scale(${String(1 / zoom)})`,
              zIndex: 2147482500
            }}
          >
            {distance.value}
          </span>
        </div>
      );
    })}
  </>
);

export default DistanceLines;
