import { someOf } from '../../../../skillParts';
import PartMark from '../../../PartMark';

export type SkillBlanksProps = {
  id: string;
  /** What the field still has in brackets, as it is written. */
  blanks: string[];
};

/** What a field still waits for, said under it: the mark above says which part, this says which words. */
const SkillBlanks = ({ id, blanks }: SkillBlanksProps) =>
  blanks.length > 0 && (
    <p id={id} className="flex items-baseline gap-1.5 text-xs text-amber-700 dark:text-amber-300">
      <PartMark standing="unfinished" />
      <span>{`Change to your own words: ${someOf(blanks)}`}</span>
    </p>
  );

export default SkillBlanks;
