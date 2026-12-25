import { describe, expect, it } from 'vitest';

import {
  INSTRUCTIONS_LIMITS,
  NOTES_FILE,
  readSkillFile,
  skillFileOf,
  writeSkillFile
} from '@plitzi/sdk-shared/instructions';

import {
  draftOf,
  importedSkill,
  problemsIn,
  samePart,
  saidOf,
  skillPart,
  withNotes,
  withoutSkill,
  withSkill
} from './helpers';

const skill = (name: string, body = '1. Do it.') => writeSkillFile({ name, description: `Use it for ${name}.`, body });
const FILES = {
  [NOTES_FILE]: 'We are a restaurant.',
  [skillFileOf('tone')]: skill('tone'),
  'skills/tone/references/words.md': 'guests',
  [skillFileOf('tone-of-menu')]: skill('tone-of-menu')
};

describe('a space’s instructions, part by part', () => {
  it('tells a skill’s files from another’s whose name starts alike, and nothing for one with no name', () => {
    expect(Object.keys(FILES).filter(skillPart('tone'))).toEqual([
      skillFileOf('tone'),
      'skills/tone/references/words.md'
    ]);
    expect(Object.keys(FILES).filter(skillPart(''))).toEqual([]);
    expect(Object.keys(withoutSkill(FILES, 'tone'))).toEqual([NOTES_FILE, skillFileOf('tone-of-menu')]);
  });

  it('sees whether a part says the same, whatever the order or the rest', () => {
    const other = { ...Object.fromEntries(Object.entries(FILES).reverse()), [NOTES_FILE]: 'We are a hotel.' };

    expect(samePart(FILES, other, skillPart('tone'))).toBe(true);
    expect(samePart(FILES, withoutSkill(FILES, 'tone'), skillPart('tone'))).toBe(false);
  });

  it('puts a skill back in place of the one it was, its files with it, and forgets notes emptied', () => {
    const draft = draftOf(FILES, 'tone');
    expect(draft).toMatchObject({ name: 'tone', body: '1. Do it.', references: { 'references/words.md': 'guests' } });
    const renamed = withSkill(FILES, { ...draft, name: 'Our tone' }, 'tone');

    expect(Object.keys(renamed).filter(skillPart('tone'))).toEqual([]);
    expect(renamed['skills/our-tone/references/words.md']).toBe('guests');
    expect(readSkillFile(renamed[skillFileOf('our-tone')])).toMatchObject({ ok: true, skill: { name: 'our-tone' } });
    expect(withNotes(FILES, '  ')).not.toHaveProperty([NOTES_FILE]);
  });

  it('opens a file that is no skill as its text, never as nothing', () => {
    expect(draftOf({ [skillFileOf('odd')]: 'No front matter.' }, 'odd')).toEqual({
      name: 'odd',
      description: '',
      body: 'No front matter.',
      references: {}
    });
  });

  it('says a problem by what the person sees, never by a path', () => {
    expect(saidOf({ file: NOTES_FILE, message: 'is too long' })).toBe('This text is too long.');
    expect(saidOf({ file: skillFileOf('tone'), message: 'is too long' })).toBe('This skill is too long.');
    expect(saidOf({ file: 'skills/tone/references/words.md', message: 'is empty' })).toBe(
      'The file words.md is empty.'
    );
  });

  it('says one skill too many, whichever is being written', () => {
    const many = Object.fromEntries(
      Array.from({ length: INSTRUCTIONS_LIMITS.skills + 1 }, (_, index) => {
        const name = `s-${String(index)}`;

        return [skillFileOf(name), skill(name)];
      })
    );

    expect(problemsIn(many, skillPart('s-0')).join(' ')).toContain('the most there can be');
    expect(problemsIn(FILES, skillPart('tone'))).toEqual([]);
  });
});

describe('a SKILL.md brought in', () => {
  it('is named by itself, or by its file when that says something', () => {
    expect(importedSkill('whatever.md', skill('deploy')).draft.name).toBe('deploy');
    expect(importedSkill('Our Menu.md', 'Just the steps.')).toEqual({
      draft: { name: 'our-menu', description: '', body: 'Just the steps.', references: {} },
      leftOut: []
    });
    expect(importedSkill('SKILL.md', 'Just the steps.').draft.name).toBe('');
  });
});
