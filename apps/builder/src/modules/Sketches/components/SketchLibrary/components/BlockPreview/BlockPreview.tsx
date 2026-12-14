import type { PreviewBox } from '../../../../helpers/blockPreview';

export type BlockPreviewProps = {
  /** The size of what is drawn, and each of its layers and objects where it lands. */
  width: number;
  height: number;
  boxes: readonly PreviewBox[];
};

/** A block, or a page of them, drawn small: each layer and object where it lands, in the space's colours. */
const BlockPreview = ({ width, height, boxes }: BlockPreviewProps) => {
  return (
    <svg
      aria-hidden
      className="border-ui-line h-20 w-full shrink-0 rounded-md border bg-white"
      viewBox={`0 0 ${String(width)} ${String(Math.max(height, 1))}`}
      preserveAspectRatio="xMidYMin meet"
    >
      {boxes.map(box => {
        if (box.what === 'heading' || box.what === 'text' || box.what === 'link') {
          const bar = Math.min(box.height * 0.7, box.what === 'heading' ? 36 : 14);

          return (
            <rect
              key={box.id}
              x={box.x}
              y={box.y + (box.height - bar) / 2}
              width={box.width * (box.what === 'heading' ? 0.75 : 0.9)}
              height={bar}
              rx={bar / 3}
              fill={box.color ?? '#a1a1aa'}
              opacity={box.what === 'heading' ? 0.85 : 0.45}
            />
          );
        }

        if (box.what === 'icon') {
          return (
            <circle
              key={box.id}
              cx={box.x + box.width / 2}
              cy={box.y + box.height / 2}
              r={box.width / 2}
              fill={box.color ?? '#a1a1aa'}
              opacity={0.6}
            />
          );
        }

        if (box.what === 'image') {
          return <rect key={box.id} x={box.x} y={box.y} width={box.width} height={box.height} rx={8} fill="#d4d4d8" />;
        }

        if (box.what === 'input') {
          return (
            <rect
              key={box.id}
              x={box.x}
              y={box.y}
              width={box.width}
              height={box.height}
              rx={6}
              fill="none"
              stroke="#a1a1aa"
              strokeWidth={2}
            />
          );
        }

        return box.fill ? (
          <rect
            key={box.id}
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            rx={box.what === 'layer' ? 0 : 8}
            fill={box.fill}
          />
        ) : null;
      })}
    </svg>
  );
};

export default BlockPreview;
