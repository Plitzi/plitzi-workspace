import { describe, expect, it } from 'vitest';

import { emptySpace } from '../helpers';
import { readResource } from '../resources';

const ENV = { environment: 'main' } as const;
const NOTES = 'Call them guests, never users.';
const SKILL = '---\nname: tone\ndescription: "Use it: before writing."\n---\n\nWarm and short.\n';

const told = (files: Record<string, string>) => ({ ...emptySpace(), instructions: { version: 'v1', files } });
const read = (files: Record<string, string>, uri: string) => readResource(told(files), ENV, uri)?.data;

describe('the space’s own instructions', () => {
  it('open the primer: the notes whole, each skill by when to use it', () => {
    expect(read({ 'AGENTS.md': NOTES, 'skills/tone/SKILL.md': SKILL }, 'plitzi://primer/main')).toMatchObject({
      spaceInstructions: {
        notes: NOTES,
        skills: [
          { name: 'space-tone', when: 'Use it: before writing.', read: 'plitzi://instructions/skills/tone/SKILL.md' }
        ]
      }
    });
  });

  it('add nothing to the primer of a space that says none', () => {
    expect(read({}, 'plitzi://primer/main')).not.toHaveProperty('spaceInstructions');
    expect(read({ 'AGENTS.md': '  \n' }, 'plitzi://primer/main')).not.toHaveProperty('spaceInstructions');
  });

  it('are read one file at a time, and one there is not is not found', () => {
    const files = { 'AGENTS.md': NOTES, 'skills/tone/SKILL.md': SKILL };

    expect(read(files, 'plitzi://instructions')).toMatchObject({
      available: true,
      files: ['plitzi://instructions/AGENTS.md', 'plitzi://instructions/skills/tone/SKILL.md']
    });
    expect(read(files, 'plitzi://instructions/skills/tone/SKILL.md')).toEqual({
      path: 'skills/tone/SKILL.md',
      text: SKILL
    });
    expect(readResource(told(files), ENV, 'plitzi://instructions/skills/none/SKILL.md')).toBeNull();
  });

  it('say so where a deployment keeps none', () => {
    expect(readResource(emptySpace(), ENV, 'plitzi://instructions')?.data).toMatchObject({ available: false });
  });
});
