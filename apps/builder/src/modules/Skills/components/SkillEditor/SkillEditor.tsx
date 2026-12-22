import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import { skillNameOf } from '@plitzi/sdk-shared/instructions';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import SaveBar from '@pmodules/App/components/SaveBar';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import SkillFiles from './components/SkillFiles';
import { problemsIn, saidOf, skillPart, withSkill } from '../../helpers';

import type { InstructionsFiles, SkillDraft } from '../../helpers';
import type { SkillsChange } from '../../useSkills';
import type { InstructionsSaveResult } from '@plitzi/sdk-shared/instructions';

export type SkillEditorProps = {
  /** The skill's name in the space, or nothing for a new one. */
  name: string;
  /** What the form starts with: the skill as it is kept, a starter, or a file brought in. */
  start: SkillDraft;
  /** Said above the form of a skill brought in: what of its file was left out. */
  leftOut?: string[];
  files: InstructionsFiles;
  onSave: (change: SkillsChange) => Promise<InstructionsSaveResult | undefined>;
  onClose: () => void;
};

const STEPS_PLACEHOLDER =
  'Write it as you would explain it to a new colleague:\n1. Use the “post” page as the model.\n2. Write a title of up to eight words.\n3. …';

/**
 * One skill, in the three things it is: its name, when an agent should use it — the only part it sees until then — and
 * what to do. Written as a person speaks; the file's own format is never theirs to know.
 */
const SkillEditor = ({ name, start, leftOut = [], files, onSave, onClose }: SkillEditorProps) => {
  const { showDialog } = useModal();
  const [draft, setDraft] = useState<SkillDraft>(start);
  const [from, setFrom] = useState(files);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = name === '';
  const dirty = isNew
    ? [draft.name, draft.description, draft.body].some(text => text.trim() !== '')
    : JSON.stringify(draft) !== JSON.stringify(start);
  const slug = skillNameOf(draft.name);

  const change = useCallback((next: Partial<SkillDraft>) => {
    setProblems([]);
    setDraft(previous => ({ ...previous, ...next }));
  }, []);

  const handleName = useCallback((value: string) => change({ name: value }), [change]);
  const handleDescription = useCallback((value: string) => change({ description: value }), [change]);
  const handleBody = useCallback((value: string) => change({ body: value }), [change]);
  const handleFiles = useCallback((references: Record<string, string>) => change({ references }), [change]);

  const saveSkill = useCallback(async () => {
    const apply = (current: InstructionsFiles) => withSkill(current, draft, name);
    const taken = slug !== name && Object.keys(files).some(skillPart(slug));
    const wrong = taken
      ? [`There is already a skill called “${slug}”: give this one another name.`]
      : problemsIn(apply(files), skillPart(slug));
    // With no name its file has none either, and nothing in it is worth saying before that.
    setProblems(slug === '' ? ['Give the skill a name.'] : wrong);
    if (slug === '' || wrong.length > 0) {
      return;
    }

    setSaving(true);
    try {
      const result = await onSave({ isPart: skillPart(name, slug), from, apply });
      if (result?.ok) {
        onClose();
      } else if (result) {
        setProblems('problems' in result ? result.problems.map(saidOf) : [result.refusal.error]);
        setFrom(files);
      }
    } finally {
      setSaving(false);
    }
  }, [draft, files, from, name, onClose, onSave, slug]);

  const handleSave = useCallback(() => {
    void saveSkill();
  }, [saveSkill]);

  const handleBack = useCallback(async () => {
    if (!dirty) {
      onClose();

      return;
    }

    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Discard changes</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="px-3 py-2">
          <h4>This skill has changes that are not saved. Discard them?</h4>
        </div>
      </Modal.Body>,
      confirmFooter('Discard', true),
      { size: 'sm' }
    );
    if (confirmed) {
      onClose();
    }
  }, [dirty, onClose, showDialog]);

  return (
    <ViewPage narrow onBack={handleBack} backLabel="Skills" title={isNew ? 'New skill' : name}>
      {leftOut.length > 0 && (
        <Notice tone="caution">
          {`Left out of the file: ${leftOut.join(', ')}. A skill here is only text, so it cannot give an agent tools or run anything.`}
        </Notice>
      )}
      <ViewSection
        id="skill"
        title="The skill"
        footer={
          <SaveBar
            dirty={dirty}
            saving={saving}
            note="Agents can use it the next time they start on this space."
            saveLabel={isNew ? 'Create skill' : 'Save'}
            onSave={handleSave}
          />
        }
      >
        <Input
          size="sm"
          id="skill-name"
          name="skillName"
          label="Name"
          placeholder="Publish a post"
          value={draft.name}
          onChange={handleName}
        />
        {slug !== '' && slug !== draft.name && (
          <span className="text-ui-fg-subtle text-xs">
            Agents see it as <code className="text-ui-fg-muted font-mono">{slug}</code>
          </span>
        )}
        <TextArea
          size="sm"
          id="skill-when"
          name="skillWhen"
          label="When to use it"
          placeholder="Use it when somebody asks for a new blog post."
          rows={2}
          value={draft.description}
          onChange={handleDescription}
        />
        <TextArea
          size="sm"
          id="skill-steps"
          name="skillSteps"
          label="What to do"
          placeholder={STEPS_PLACEHOLDER}
          rows={14}
          value={draft.body}
          onChange={handleBody}
        />
        {problems.map(problem => (
          <Notice key={problem} tone="danger">
            {problem}
          </Notice>
        ))}
      </ViewSection>
      <SkillFiles files={draft.references} onChange={handleFiles} />
    </ViewPage>
  );
};

export default SkillEditor;
