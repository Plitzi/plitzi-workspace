import { describe, expect, it } from 'vitest';

import { INSTRUCTIONS_LIMITS, instructionsProblems, skillFileOf, skillNameOf } from '@plitzi/sdk-shared/instructions';

import { withSkill } from './helpers';
import { blanksIn, NO_PARTS, readParts, SKILL_PARTS, writeParts } from './skillParts';
import { TEMPLATES } from './skillTemplates';

describe('the parts of a skill', () => {
  it('are read back as they were written', () => {
    const parts = { ...NO_PARTS, goal: 'Done.', steps: '1. Do.\n\n### Later\n\n2. Go.', checks: '- Look.' };
    expect(readParts(writeParts(parts))).toEqual(parts);
    expect(readParts('')).toEqual(NO_PARTS);
  });

  it('need no heading for steps alone', () => {
    expect(writeParts({ ...NO_PARTS, steps: '1. Do.' })).toBe('1. Do.');
    expect(readParts('1. Do.')).toEqual({ ...NO_PARTS, steps: '1. Do.' });
  });

  it('are not made of a text they would change: other headings, another order, words before the first', () => {
    expect(readParts('## Notes\n\nOne.')).toBeUndefined();
    expect(readParts('## Rules\n\n- One.\n\n## Goal\n\nTwo.')).toBeUndefined();
    expect(readParts('Before.\n\n## Rules\n\n- One.')).toBeUndefined();
  });

  it('take a heading inside code for code', () => {
    const example = '```md\n## Rules\n```';
    expect(readParts(writeParts({ ...NO_PARTS, steps: '1. Do.', example }))?.example).toBe(example);
  });

  it('leave to its writer what is in brackets, and no link or box to tick', () => {
    expect(blanksIn('In [euros], see [prices](https://a.b)', '- [ ] one\n- [x] two\n`[euros]` [our name]')).toEqual([
      '[euros]',
      '[our name]'
    ]);
  });
});

describe('the templates', () => {
  it.each(TEMPLATES.map(template => [template.label, template] as const))('%s is a skill whole', (_label, template) => {
    const { skill } = template;
    const files = withSkill({}, { ...skill, references: {} }, '');
    expect(instructionsProblems(files)).toEqual([]);
    expect(Object.keys(files)).toEqual([skillFileOf(skillNameOf(skill.name))]);

    const parts = readParts(skill.body);
    SKILL_PARTS.forEach(part => expect(parts?.[part], part).toBeTruthy());
    expect(skill.description).toContain('Use it ');
    expect(skill.description.length).toBeLessThan(INSTRUCTIONS_LIMITS.description);
  });
});
