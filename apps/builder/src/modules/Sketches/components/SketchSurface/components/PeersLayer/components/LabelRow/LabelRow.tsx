import { peerLabelOf } from '../../../../../../helpers/peerLabel';

export type LabelRowProps = {
  /** Where what is selected is, on the sketch, and who has it selected. */
  row: { x: number; y: number; width: number; names: { key: string; name: string; color: string }[] };
  zoom: number;
};

/**
 * Who has a thing selected, above its top left corner in their colours, at the screen's size whatever the zoom: each
 * name as the room along its top allows — the name, the initial, or nothing.
 */
const LabelRow = ({ row, zoom }: LabelRowProps) => {
  const room = (row.width * zoom) / row.names.length;
  const shown = row.names.flatMap(each => {
    const label = peerLabelOf(each.name, room);

    return label === undefined ? [] : [{ ...each, label }];
  });

  if (shown.length === 0) {
    return null;
  }

  return (
    <div
      className="absolute flex origin-bottom-left gap-px"
      style={{ left: row.x, top: row.y, transform: `translateY(-100%) scale(${String(1 / zoom)})` }}
    >
      {shown.map(each => (
        <span
          key={each.key}
          title={each.name}
          className="rounded-t px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-white"
          style={{ background: each.color }}
        >
          {each.label}
        </span>
      ))}
    </div>
  );
};

export default LabelRow;
