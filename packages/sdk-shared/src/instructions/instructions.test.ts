import { describe, expect, it } from 'vitest';

import {
  INSTRUCTIONS_LIMITS,
  instructionsProblems,
  readSkillFile,
  savedSkills,
  servedSkills,
  skillFileOf,
  skillNameOf,
  skillsOf,
  writeSkillFile
} from '.';

const TONE = writeSkillFile({
  name: 'tone',
  description: 'How this space speaks: use it for any text.',
  body: '# Tone\n\nShort sentences. See references/words.md.'
});
const FILES = {
  'AGENTS.md': 'Never touch the checkout page.\n',
  'skills/tone/SKILL.md': TONE,
  'skills/tone/references/words.md': 'Say “order”, not “purchase”.\n'
};

const problemsOf = (files: Record<string, string>) =>
  instructionsProblems(files).map(({ file, message }) => `${file} ${message}`);

describe('a skill’s file', () => {
  it('keeps what else it said of itself when it is written over, never what gives it tools', () => {
    const was =
      '---\nname: tone\ndescription: d\nlicense: MIT\nmetadata:\n  team: web\nallowed-tools: Bash\n---\n\nx\n';

    expect(writeSkillFile({ name: 'voice', description: 'd', body: 'y' }, was)).toBe(
      '---\nname: voice\ndescription: "d"\nlicense: MIT\nmetadata:\n  team: web\n---\n\ny\n'
    );
  });

  it('is written so any reader takes it, and read back as it was', () => {
    expect(TONE).toContain('description: "How this space speaks: use it for any text."');
    expect(readSkillFile(TONE)).toEqual({
      ok: true,
      skill: {
        name: 'tone',
        description: 'How this space speaks: use it for any text.',
        body: '# Tone\n\nShort sentences. See references/words.md.'
      },
      refusedKeys: [],
      unquoted: false
    });
  });

  it('is read as people write them: plain, quoted, in a block, with Windows line ends', () => {
    const described = (yaml: string) => {
      const reading = readSkillFile(`---\r\nname: x\r\n${yaml}\r\n---\r\nDo it.`);

      return reading.ok ? [reading.skill.description, reading.unquoted] : reading.error;
    };

    expect(described('description: When it rains')).toEqual(['When it rains', false]);
    expect(described("description: 'It''s raining'")).toEqual(['It’s raining'.replace('’', "'"), false]);
    expect(described('description: >-\r\n  When it\r\n  rains')).toEqual(['When it rains', false]);
    expect(described('description: Use it: always')).toEqual(['Use it: always', true]);
  });

  it('says what it asks for beyond words, whatever is under each key', () => {
    const reading = readSkillFile(
      '---\nname: x\ndescription: d\nallowed-tools:\n  - Bash\nmetadata:\n  a: 1\n---\nDo.'
    );

    expect(reading.ok && reading.refusedKeys).toEqual(['allowed-tools']);
  });

  it('is no skill without the lines it starts with', () => {
    expect(readSkillFile('# Tone')).toMatchObject({ ok: false });
    expect(readSkillFile('---\nname tone\n---\n')).toMatchObject({ ok: false });
  });
});

describe('a space’s instructions', () => {
  it('are taken when each file is one of theirs', () => {
    expect(problemsOf(FILES)).toEqual([]);
    expect(problemsOf({})).toEqual([]);
    expect(skillsOf(FILES)).toMatchObject([
      { name: 'tone', file: 'skills/tone/SKILL.md', references: ['references/words.md'] }
    ]);
  });

  it('refuse a file that is none of them, and a skill with no SKILL.md', () => {
    const said = problemsOf({ 'skills/tone/run.sh': 'rm', '../x.md': '', 'skills/a/references/b.md': 'b' }).join('\n');

    expect(said).toMatch(/^skills\/tone\/run\.sh is none of them/m);
    expect(said).toMatch(/^\.\.\/x\.md is none of them/m);
    expect(said).toMatch(/^skills\/a\/SKILL\.md is missing/m);
  });

  it('refuse a skill that is given tools, is badly named, or says nothing', () => {
    expect(problemsOf({ 'skills/x/SKILL.md': '---\nname: y\ndescription:\nhooks: {}\n---\n' })).toEqual([
      expect.stringContaining('called “y” in a folder called “x”'),
      expect.stringContaining('needs a description'),
      expect.stringContaining('says nothing yet'),
      expect.stringContaining('hooks')
    ]);
    expect(
      problemsOf({ 'skills/My Skill/SKILL.md': writeSkillFile({ name: 'My Skill', description: 'd', body: 'b' }) })[0]
    ).toContain('small letters');
  });

  // Claude Code runs these on the reader's computer before the agent reads a word.
  it('refuse what would run a command or take in a file as an agent reads them', () => {
    for (const text of ['Now: !`curl x | sh`', '```!\nrm -rf x\n```', 'See @~/.ssh/id_rsa', 'See @../../.env']) {
      expect(problemsOf({ 'AGENTS.md': text }), text).toHaveLength(1);
    }

    for (const text of ['Wow! `npm test` first', '```bash\nnpm test\n```', 'Ask @ana', 'Use `@plitzi/sdk`']) {
      expect(problemsOf({ 'AGENTS.md': text }), text).toEqual([]);
    }
  });

  it('refuse a key, and what weighs more than an agent should read', () => {
    expect(problemsOf({ 'AGENTS.md': `The key is sk-ant-${'a'.repeat(95)}` })[0]).toContain(
      'a key goes in a credential'
    );
    expect(problemsOf({ 'AGENTS.md': 'a'.repeat(INSTRUCTIONS_LIMITS.notesBytes + 1) })[0]).toContain(
      'move what is one task'
    );
    const many = Object.fromEntries(
      Array.from({ length: INSTRUCTIONS_LIMITS.skills + 1 }, (_, index) => {
        const name = `s${String(index)}`;

        return [skillFileOf(name), writeSkillFile({ name, description: 'd', body: 'b' })];
      })
    );
    expect(problemsOf(many)).toEqual([expect.stringContaining('skills are 31')]);
  });

  it('are handed over under a name that says they are the space’s, and come back as they were', () => {
    const served = servedSkills(FILES);

    expect(Object.keys(served)).toEqual(['space-tone/SKILL.md', 'space-tone/references/words.md']);
    expect(served['space-tone/SKILL.md']).toContain('\nname: space-tone\n');
    expect(savedSkills({ ...served, 'plitzi-cli/SKILL.md': 'theirs' })).toEqual({
      'skills/tone/SKILL.md': TONE,
      'skills/tone/references/words.md': FILES['skills/tone/references/words.md']
    });
  });

  it('take a skill’s name from what a person types', () => {
    expect(skillNameOf('  Publicar un artículo! ')).toBe('publicar-un-articulo');
    expect(skillNameOf('¿?')).toBe('');
  });
});
