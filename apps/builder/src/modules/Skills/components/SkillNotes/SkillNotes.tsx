import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import { INSTRUCTIONS_LIMITS, instructionsBytes, NOTES_FILE } from '@plitzi/sdk-shared/instructions';
import Notice from '@pmodules/App/components/Notice';
import SaveBar from '@pmodules/App/components/SaveBar';
import ViewSection from '@pmodules/App/components/ViewSection';

import { isNotes, problemsIn, saidOf, withNotes } from '../../helpers';

import type { InstructionsFiles } from '../../helpers';
import type { SkillsChange } from '../../useSkills';
import type { InstructionsSaveResult } from '@plitzi/sdk-shared/instructions';

export type SkillNotesProps = {
  files: InstructionsFiles;
  onSave: (change: SkillsChange) => Promise<InstructionsSaveResult | undefined>;
};

const PLACEHOLDER =
  'For example:\nWe are a small restaurant in Lisbon. Write in Portuguese first, then in English.\nCall them guests, never users.\nDo not touch the booking page without asking.';

/** Rounded up: a line written is never “0.0”. */
const kb = (bytes: number): string => (Math.ceil(bytes / 102.4) / 10).toFixed(1);

/** What every agent reads before it starts, whatever it is asked: short, since each conversation begins with it. */
const SkillNotes = ({ files, onSave }: SkillNotesProps) => {
  const saved = Object.hasOwn(files, NOTES_FILE) ? files[NOTES_FILE] : '';
  // Kept apart from what is saved only while it differs, with the files it was started from.
  const [edit, setEdit] = useState<{ text: string; from: InstructionsFiles }>();
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const text = edit?.text ?? saved;
  const bytes = instructionsBytes(text);

  const handleChange = useCallback(
    (value: string) => {
      setProblems([]);
      setEdit(previous => (value === saved ? undefined : { text: value, from: previous?.from ?? files }));
    },
    [files, saved]
  );

  const handleDiscard = useCallback(() => {
    setProblems([]);
    setEdit(undefined);
  }, []);

  const saveNotes = useCallback(async () => {
    if (!edit) {
      return;
    }

    const apply = (current: InstructionsFiles) => withNotes(current, edit.text);
    const wrong = problemsIn(apply(files), isNotes);
    if (wrong.length > 0) {
      setProblems(wrong);

      return;
    }

    setSaving(true);
    try {
      const result = await onSave({ isPart: isNotes, from: edit.from, apply });
      if (result?.ok) {
        setEdit(undefined);
      } else if (result) {
        setProblems('problems' in result ? result.problems.map(saidOf) : [result.refusal.error]);
        // Said once: saving again keeps this text over theirs.
        setEdit({ text: edit.text, from: files });
      }
    } finally {
      setSaving(false);
    }
  }, [edit, files, onSave]);

  const handleSave = useCallback(() => {
    void saveNotes();
  }, [saveNotes]);

  return (
    <ViewSection
      id="agent-notes"
      title="General instructions"
      description="This is not a skill. It is one text for the whole space, and agents read it at the start of every conversation, whatever you ask for. Write what is always true: what your site is, how you write and what not to touch. Leave how to do one task to a skill."
      actions={
        <span className="text-ui-fg-subtle text-xs tabular-nums">
          {`${kb(bytes)} of ${kb(INSTRUCTIONS_LIMITS.notesBytes)} KB`}
        </span>
      }
      footer={
        <SaveBar
          dirty={edit !== undefined}
          saving={saving}
          note="Agents read it the next time they start on this space."
          onSave={handleSave}
          onDiscard={handleDiscard}
        />
      }
    >
      <TextArea
        size="sm"
        id="agent-notes-text"
        name="agentNotes"
        aria-label="General instructions for every agent"
        placeholder={PLACEHOLDER}
        rows={7}
        value={text}
        onChange={handleChange}
      />
      {problems.map(problem => (
        <Notice key={problem} tone="danger">
          {problem}
        </Notice>
      ))}
    </ViewSection>
  );
};

export default SkillNotes;
