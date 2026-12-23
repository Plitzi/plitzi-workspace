import Button from '@plitzi/plitzi-ui/Button';
import Icon from '@plitzi/plitzi-ui/Icon';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useMemo, useRef, useState } from 'react';

import { skillsOf } from '@plitzi/sdk-shared/instructions';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { createKeptWork, useKeptKey } from '@pmodules/FileTree';

import SkillEditor from './components/SkillEditor';
import SkillNotes from './components/SkillNotes';
import SkillRow from './components/SkillRow';
import SkillsAside from './components/SkillsAside';
import SkillTemplates from './components/SkillTemplates';
import { draftOf, importedSkill, saidOf, skillPart, withoutSkill } from './helpers';
import useSkills from './useSkills';

import type { SkillWork } from './components/SkillEditor';
import type { InstructionsFiles, SkillDraft } from './helpers';
import type { SkillText } from '@plitzi/sdk-shared/instructions';
import type { ChangeEvent } from 'react';

const NO_FILES: InstructionsFiles = {};

type Editing = { name: string; start: SkillDraft; leftOut?: string[]; work?: SkillWork };

const kept = createKeptWork<Editing>();

/**
 * How the people of a space want its agents to work: the skills they pick up when a task asks for one, and the general
 * instructions they read every time. Written here in plain words, and handed to any agent that works on the space — over the MCP, and in
 * a project the CLI takes out.
 */
const Skills = () => {
  const { draft, error, isLoading, save } = useSkills();
  const { showDialog } = useModal();
  const fileInput = useRef<HTMLInputElement>(null);
  const key = useKeptKey('skill');
  // Another section opened for a moment, the skill being written is found as it was left.
  const [editing, setEditing] = useState<Editing | undefined>(() => kept.find(key));
  const [choosing, setChoosing] = useState(false);
  const [problem, setProblem] = useState('');
  const files = draft?.files ?? NO_FILES;
  const skills = useMemo(() => skillsOf(files), [files]);
  const names = useMemo(() => skills.map(({ name }) => name), [skills]);

  const open = useCallback(
    (next: Editing | undefined) => {
      kept.drop(key);
      setProblem('');
      setChoosing(false);
      setEditing(next);
    },
    [key]
  );

  const handleWork = useCallback(
    (work: SkillWork | undefined) => {
      if (editing && work) {
        kept.keep(key, { ...editing, work });
      } else {
        kept.drop(key);
      }
    },
    [editing, key]
  );

  const handleNew = useCallback(() => {
    open(undefined);
    setChoosing(true);
  }, [open]);
  const handleTemplate = useCallback(
    (skill: SkillText) => open({ name: '', start: { ...skill, references: {} } }),
    [open]
  );
  const handleSelect = useCallback((name: string) => open({ name, start: draftOf(files, name) }), [files, open]);
  const handleClose = useCallback(() => open(undefined), [open]);

  const handleRemove = useCallback(
    async (name: string) => {
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Remove skill</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>{`Agents will no longer know how to do “${name}”. Remove it?`}</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Remove', true),
        { size: 'sm' }
      );
      if (!confirmed) {
        return;
      }

      const result = await save({
        isPart: skillPart(name),
        from: files,
        apply: current => withoutSkill(current, name)
      });
      if (result && !result.ok) {
        setProblem('problems' in result ? result.problems.map(saidOf).join(' ') : result.refusal.error);
      }
    },
    [files, save, showDialog]
  );

  const handleImport = useCallback(() => fileInput.current?.click(), []);

  const handleFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.target;
      const file = input.files?.item(0);
      if (!file) {
        return;
      }

      const { draft: start, leftOut } = importedSkill(file.name, await file.text());
      // Cleared, or choosing the same file again would say nothing.
      input.value = '';
      open({ name: '', start, leftOut });
    },
    [open]
  );

  if (editing) {
    return (
      <SkillEditor
        // Another skill is another form: nothing of the one before stays in it.
        key={editing.name}
        {...editing}
        files={files}
        names={names}
        onSave={save}
        onWork={handleWork}
        onClose={handleClose}
        onSelect={handleSelect}
        onNew={handleNew}
      />
    );
  }

  if (choosing) {
    return (
      <SkillsAside names={names} current="" onSelect={handleSelect} onNew={handleNew}>
        <ViewPage
          narrow
          onBack={handleClose}
          backLabel="Skills"
          title="New skill"
          description="What should your agents learn to do?"
          className="@container"
        >
          <SkillTemplates onChoose={handleTemplate} />
        </ViewPage>
      </SkillsAside>
    );
  }

  return (
    <ViewPage
      narrow
      title="Skills"
      description="Teach AI agents, such as Claude or Codex, how you work. Skills teach one task each, and general instructions are for every task. Visitors never see them."
    >
      {isLoading && (
        <div className="flex justify-center py-12">
          <Icon icon="fa-solid fa-sync fa-spin fa-2x" title="Loading" />
        </div>
      )}
      {error && <Notice tone="danger">{`The skills could not be read: ${error}`}</Notice>}
      {draft && (
        <>
          <ViewSection
            id="skills"
            title="Your skills"
            description="One task each. An agent reads a skill only when the task you ask for matches it."
            actions={
              <>
                <Button size="sm" intent="secondary" onClick={handleImport}>
                  Import
                </Button>
                {skills.length > 0 && (
                  <Button size="sm" iconPlacement="before" onClick={handleNew}>
                    <Button.Icon icon="fa-solid fa-plus" />
                    New skill
                  </Button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept=".md,text/markdown"
                  aria-label="Import a SKILL.md file"
                  className="hidden"
                  onChange={handleFile}
                />
              </>
            }
          >
            {problem && <Notice tone="danger">{problem}</Notice>}
            {skills.length === 0 && (
              <>
                <p className="text-ui-fg-muted text-sm leading-relaxed">
                  No skills yet. Think of a task you explain again and again, and write it once.
                </p>
                <SkillTemplates onChoose={handleTemplate} />
              </>
            )}
            {skills.length > 0 && (
              <ul className="flex flex-col gap-3">
                {skills.map(skill => (
                  <SkillRow key={skill.name} skill={skill} onSelect={handleSelect} onRemove={handleRemove} />
                ))}
              </ul>
            )}
          </ViewSection>
          <SkillNotes files={files} onSave={save} />
        </>
      )}
    </ViewPage>
  );
};

export default Skills;
