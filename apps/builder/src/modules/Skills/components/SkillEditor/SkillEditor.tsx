import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { skillFileOf, skillNameOf } from '@plitzi/sdk-shared/instructions';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import SaveBar from '@pmodules/App/components/SaveBar';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import SkillBlanks, { BLANKS_BOX } from './components/SkillBlanks';
import SkillField from './components/SkillField';
import SkillFiles from './components/SkillFiles';
import SkillGuide from './components/SkillGuide';
import SkillPreview from './components/SkillPreview';
import { problemsIn, saidOf, skillPart, withSkill } from '../../helpers';
import { blanksIn, partsFrom, readParts, someOf, standingOf, writeParts } from '../../skillParts';
import SkillsAside from '../SkillsAside';

import type { InstructionsFiles, SkillDraft } from '../../helpers';
import type { SkillPart, SkillParts } from '../../skillParts';
import type { SkillsChange } from '../../useSkills';
import type { InstructionsSaveResult } from '@plitzi/sdk-shared/instructions';

/** A skill as it is being written, and the copy of the space's skills it was started from. */
export type SkillWork = { draft: SkillDraft; from: InstructionsFiles };

export type SkillEditorProps = {
  /** The skill's name in the space, or nothing for a new one. */
  name: string;
  /** What the form starts with: the skill as it is kept, a starter, or a file brought in. */
  start: SkillDraft;
  /** What was written of it before its section was closed. */
  work?: SkillWork;
  /** Said above the form of a skill brought in: what of its file was left out. */
  leftOut?: string[];
  files: InstructionsFiles;
  /** The space's skills, by name: the way to another one from here. */
  names: string[];
  onSave: (change: SkillsChange) => Promise<InstructionsSaveResult | undefined>;
  /** What is written and not saved, each time it changes; nothing, once there is none. */
  onWork: (work: SkillWork | undefined) => void;
  onClose: () => void;
  onSelect: (name: string) => void;
  onNew: () => void;
};

type PartField = { part: SkillPart; label: string; hint: string; placeholder: string; rows: number };

const FIELDS: PartField[] = [
  {
    part: 'goal',
    label: 'Goal',
    hint: 'What there is when it is done. It helps the agent decide when the steps do not cover something.',
    placeholder: 'A new post that looks like the others, ready for a person to read.',
    rows: 2
  },
  {
    part: 'steps',
    label: 'Steps',
    hint: 'One action for each line, in order. Say what each thing is on the page: “the name is a heading, the price is a text”.',
    placeholder: '1. Use the newest post as the model.\n2. Write a title of up to eight words.\n3. …',
    rows: 7
  },
  {
    part: 'rules',
    label: 'Rules',
    hint: 'What it must always or never do, and what to write when nobody said something: “no price: write Ask us, never guess”. Be exact: “up to 60 characters”, not “short”.',
    placeholder: '- If nobody said the price, write “Ask us”. Never guess it.\n- Do not change the other posts.',
    rows: 5
  },
  {
    part: 'example',
    label: 'Example',
    hint: 'One result that you would accept as it is. An agent copies an example better than it follows a description.',
    placeholder: 'Title: “How we choose our coffee”',
    rows: 4
  },
  {
    part: 'checks',
    label: 'Before you finish',
    hint: 'What the agent has to check before it says it is done. Write things that it can see.',
    placeholder: '- The post is in the list and its link opens it.\n- It reads well at phone width.',
    rows: 4
  }
];

const fieldId = (part: SkillPart): string => `skill-${part}`;

/**
 * One skill: its name, when an agent should use it — the only part it sees until then — and what to do, asked in the
 * parts an agent follows best. Written as a person speaks; the file's own format is never theirs to know. A skill
 * brought in with a shape of its own is one text, and stays so until its writer wants it in parts.
 */
const SkillEditor = ({
  name,
  start,
  work,
  leftOut = [],
  files,
  names,
  onSave,
  onWork,
  onClose,
  onSelect,
  onNew
}: SkillEditorProps) => {
  const { showDialog } = useModal();
  const [draft, setDraft] = useState<SkillDraft>(work?.draft ?? start);
  // What is typed is kept as typed, spaces and all: the text is made of the parts, never read back while writing.
  const [parts, setParts] = useState<SkillParts | undefined>(() => readParts((work?.draft ?? start).body));
  const [from, setFrom] = useState(work?.from ?? files);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const isNew = name === '';
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);

  useEffect(() => {
    onWork(dirty ? { draft, from } : undefined);
  }, [dirty, draft, from, onWork]);

  const slug = skillNameOf(draft.name);
  const blanks = blanksIn(draft.name, draft.description, draft.body);
  const nameBlanks = blanksIn(draft.name);
  const guide = [
    { id: 'skill-when', label: 'When to use it', standing: standingOf(draft.description) },
    ...(parts ? FIELDS.map(({ part, label }) => ({ id: fieldId(part), label, standing: standingOf(parts[part]) })) : [])
  ];

  const shownAs = slug === '' ? 'your-skill' : slug;
  const preview = withSkill(files, { ...draft, name: shownAs }, name)[skillFileOf(shownAs)];

  const change = useCallback((next: Partial<SkillDraft>) => {
    setProblems([]);
    setDraft(previous => ({ ...previous, ...next }));
  }, []);

  const handleName = useCallback((value: string) => change({ name: value }), [change]);
  const handleDescription = useCallback((value: string) => change({ description: value }), [change]);
  const handleBody = useCallback((value: string) => change({ body: value }), [change]);
  const handleParts = useMemo(() => {
    const handlerOf = (part: SkillPart) => (value: string) => {
      if (parts) {
        const next = { ...parts, [part]: value };
        setParts(next);
        change({ body: writeParts(next) });
      }
    };

    return {
      goal: handlerOf('goal'),
      steps: handlerOf('steps'),
      rules: handlerOf('rules'),
      example: handlerOf('example'),
      checks: handlerOf('checks')
    };
  }, [change, parts]);

  const handleShape = useCallback(() => {
    const next = parts ? undefined : partsFrom(draft.body);
    setParts(next);
    if (next) {
      change({ body: writeParts(next) });
    }
  }, [change, draft.body, parts]);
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

    if (isNew && blanks.length > 0) {
      const anyway = await showDialog(
        <Modal.Header>
          <h4>Some of it is still in brackets</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="flex flex-col gap-2 text-sm">
            <p>{`Agents read it as it is written: ${someOf(blanks)}.`}</p>
            <p>Change it to your own words, or empty the parts that you do not need.</p>
          </div>
        </Modal.Body>,
        confirmFooter('Create it anyway', true, 'primary'),
        { size: 'sm' }
      );
      if (!anyway) {
        return;
      }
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
  }, [blanks, draft, files, from, isNew, name, onClose, onSave, showDialog, slug]);

  const handleSave = useCallback(() => {
    void saveSkill();
  }, [saveSkill]);

  /** Leaves the form for wherever it is asked to go, once what is not saved may be lost. */
  const leave = useCallback(
    async (go: () => void) => {
      const confirmed =
        !dirty ||
        (await showDialog(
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
        ));
      if (confirmed) {
        go();
      }
    },
    [dirty, showDialog]
  );

  const handleBack = useCallback(() => void leave(onClose), [leave, onClose]);
  const handleNew = useCallback(() => void leave(onNew), [leave, onNew]);
  const handleSelect = useCallback(
    (next: string) => {
      if (next !== name) {
        void leave(() => onSelect(next));
      }
    },
    [leave, name, onSelect]
  );

  return (
    <SkillsAside names={names} current={name} onSelect={handleSelect} onNew={handleNew}>
      <ViewPage narrow onBack={handleBack} backLabel="Skills" title={isNew ? 'New skill' : name}>
        {leftOut.length > 0 && (
          <Notice tone="caution">
            {`Left out of the file: ${leftOut.join(', ')}. A skill here is only text, so it cannot give an agent tools or run anything.`}
          </Notice>
        )}
        {parts && <SkillGuide items={guide} blanks={blanks} />}
        <ViewSection id="skill" title="The skill">
          <Input
            size="sm"
            id="skill-name"
            name="skillName"
            label="Name"
            className={nameBlanks.length > 0 ? BLANKS_BOX : undefined}
            aria-describedby={nameBlanks.length > 0 ? 'skill-name-blanks' : undefined}
            placeholder="Publish a post"
            value={draft.name}
            onChange={handleName}
          />
          {slug !== '' && slug !== draft.name && (
            <span className="text-ui-fg-subtle text-xs">
              Agents see it as <code className="text-ui-fg-muted font-mono">{slug}</code>
            </span>
          )}
          <SkillBlanks id="skill-name-blanks" blanks={nameBlanks} />
          <SkillField
            id="skill-when"
            label="When to use it"
            hint="The agent sees only this until it opens the skill. Say what the skill does, and the words people use when they ask for it."
            placeholder="How we write a blog post. Use it when somebody asks for a post, an article or a piece of news."
            rows={3}
            value={draft.description}
            onChange={handleDescription}
          />
        </ViewSection>
        <ViewSection
          id="skill-text"
          title="What to do"
          description={parts ? undefined : 'This skill is one text. Split into parts, it is easier to keep complete.'}
          actions={
            <Button size="xs" intent="secondary" onClick={handleShape}>
              {parts ? 'Write as one text' : 'Split into parts'}
            </Button>
          }
        >
          {parts ? (
            <div className="flex flex-col gap-6">
              {FIELDS.map(({ part, ...field }) => (
                <SkillField
                  key={part}
                  {...field}
                  id={fieldId(part)}
                  optional={part !== 'steps'}
                  value={parts[part]}
                  onChange={handleParts[part]}
                />
              ))}
            </div>
          ) : (
            <SkillField
              id="skill-body"
              label="Text"
              hint="The whole skill, as its file has it."
              placeholder="1. Use the newest post as the model."
              rows={18}
              value={draft.body}
              onChange={handleBody}
            />
          )}
        </ViewSection>
        <SkillFiles files={draft.references} onChange={handleFiles} />
        <SkillPreview text={preview} />
        {/* In sight all along the form, with why it was not saved: the skill is longer than the screen. */}
        <div className="border-ui-line bg-ui-raised sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border px-5 py-3 shadow-lg">
          {problems.map(problem => (
            <Notice key={problem} tone="danger">
              {problem}
            </Notice>
          ))}
          <div className="flex items-center gap-3">
            <SaveBar
              dirty={isNew || dirty}
              saving={saving}
              note="Agents can use it the next time they start on this space."
              saveLabel={isNew ? 'Create skill' : 'Save'}
              onSave={handleSave}
            />
          </div>
        </div>
      </ViewPage>
    </SkillsAside>
  );
};

export default SkillEditor;
