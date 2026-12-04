export type UnreadableNoteProps = {
  /** How many entries of the section the code builds in a way the panel cannot read without running it. */
  count: number;
};

/** What a section cannot read off the code as it is typed: listed as the last save has it, and said so. */
const UnreadableNote = ({ count }: UnreadableNoteProps) => {
  if (count === 0) {
    return null;
  }

  return (
    <span className="text-ui-fg-subtle px-1 text-[11px]">
      {`${String(count)} built by code the panel cannot read as you type — listed as last saved`}
    </span>
  );
};

export default UnreadableNote;
