import { describe, expect, it } from 'vitest';

import { copiesOf, copyProblems, functionsOf } from '../copies.mjs';

const total = (name, list, item) => `
export const ${name} = (${list}: Line[], currency: string): string => {
  let sum = 0;
  for (const ${item} of ${list}) {
    if (${item}.currency === currency) {
      sum += ${item}.price * ${item}.quantity;
    }
  }

  return sum.toFixed(2) + ' ' + currency;
};
`;

const read = (text, file = 'a.ts') => functionsOf(text, file).map(each => ({ ...each, file }));

const places = copies => copies.map(copy => copy.map(({ file, name }) => `${file} ${name}`));

describe('copiesOf', () => {
  it('tells a function written again under other names', () => {
    const functions = [...read(total('totalOf', 'lines', 'line')), ...read(total('sumOf', 'rows', 'row'), 'b.ts')];

    expect(places(copiesOf(functions))).toEqual([['a.ts totalOf', 'b.ts sumOf']]);
  });

  it('tells it whatever its types say', () => {
    const typed = total('totalOf', 'lines', 'line');
    const other = typed.replace('Line[]', 'readonly Row[]').replace('): string', ')');

    expect(copiesOf([...read(typed), ...read(other, 'b.ts')])).toHaveLength(1);
  });

  it('leaves alone two that read another field, or call another function', () => {
    const one = total('totalOf', 'lines', 'line');

    expect(copiesOf([...read(one), ...read(one.replace('.quantity', '.weight'), 'b.ts')])).toEqual([]);
    expect(copiesOf([...read(one), ...read(one.replace('toFixed', 'toPrecision'), 'b.ts')])).toEqual([]);
  });

  it('leaves alone a phrase of the language', () => {
    const short = 'export const nameOf = (value: Named) => value.name ?? value.id;';

    expect(copiesOf([...read(short), ...read(short, 'b.ts')])).toEqual([]);
  });

  it('says the outer function alone when one inside it is a copy with it', () => {
    const outer = name => `export const ${name} = (all: Line[][]) => {
      const each = ${total('x', 'lines', 'line').replace('export const x = ', '').trim()}
      return all.map(lines => each(lines, 'EUR')).join(', ');
    };`;

    expect(places(copiesOf([...read(outer('one')), ...read(outer('two'), 'b.ts')]))).toEqual([
      ['a.ts one', 'b.ts two']
    ]);
  });

  it('tells one that a package already has, by the package', () => {
    const [{ hash }] = read(total('totalOf', 'lines', 'line'));
    const mine = read(total('sumOf', 'rows', 'row'), 'b.ts');

    expect(places(copiesOf(mine, { [hash]: 'totalOf (src/a.ts)' }))).toEqual([
      ['@plitzi/sdk-shared totalOf (src/a.ts)', 'b.ts sumOf']
    ]);
  });
});

describe('copyProblems', () => {
  const copies = [
    [
      { file: 'a.ts', line: 2, name: 'one' },
      { file: 'b.ts', line: 9, name: 'two' }
    ]
  ];
  const kept = { copies: ['b.ts two', 'a.ts one'], why: 'The isolate takes nothing from outside.' };

  it('says every place of a copy, and the entry that would keep it', () => {
    const [said] = copyProblems(copies, []);

    expect(said).toContain('one (a.ts:2), two (b.ts:9)');
    expect(said).toContain('["a.ts one","b.ts two"]');
  });

  it('takes the ones the table keeps, whatever their order — and none with no reason', () => {
    expect(copyProblems(copies, [kept])).toEqual([]);
    expect(copyProblems(copies, [{ ...kept, why: ' ' }])).toEqual([expect.stringContaining('kept with no reason')]);
  });

  it('refuses a third place added to a kept copy, and a kept copy that is gone', () => {
    const third = [[...copies[0], { file: 'c.ts', line: 1, name: 'three' }]];

    expect(copyProblems(third, [kept])).toEqual([
      expect.stringContaining('written 3 times'),
      expect.stringContaining('no longer a copy')
    ]);
    expect(copyProblems([], [kept])).toEqual([expect.stringContaining('no longer a copy: b.ts two and a.ts one')]);
  });
});
