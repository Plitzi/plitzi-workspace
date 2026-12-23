import { describe, expect, it } from 'vitest';

import { modifiedIn, onSaved, takingSaved } from './workingFiles';

const work = { from: { a: '1', b: '1' }, files: { a: 'mine', b: '1', mine: 'new' }, clashes: [] };

describe('files being edited, when somebody else saves', () => {
  it('keeps what is being written and takes the rest', () => {
    const next = onSaved(work, { a: '1', b: 'theirs', c: 'theirs' });

    expect(next.files).toEqual({ a: 'mine', b: 'theirs', c: 'theirs', mine: 'new' });
    expect(next.clashes).toEqual([]);
    expect(modifiedIn(next)).toEqual(['a', 'mine']);
  });

  it('names the file both wrote, and goes on naming it through another save of theirs', () => {
    const once = onSaved(work, { a: 'theirs', b: '1' });

    expect(once.files.a).toBe('mine');
    expect(once.clashes).toEqual(['a']);
    expect(onSaved(once, { a: 'theirs', b: '2' }).clashes).toEqual(['a']);
  });

  it('takes away a file they removed, unless it is being edited', () => {
    expect(onSaved(work, { a: '1' }).files).toEqual({ a: 'mine', mine: 'new' });
    expect(onSaved(work, { b: '1' })).toMatchObject({ files: { a: 'mine' }, clashes: ['a'] });
  });

  it('is saved, with nothing left to say, once the saved copy is this one', () => {
    const next = onSaved(work, { ...work.files });

    expect(modifiedIn(next)).toEqual([]);
    expect(next.clashes).toEqual([]);
  });

  it('gives one file up for theirs, one they removed included', () => {
    const clash = onSaved(work, { a: 'theirs', b: '1' });

    expect(takingSaved(clash, 'a')).toMatchObject({ files: { a: 'theirs' }, clashes: [] });
    expect(takingSaved(onSaved(work, { b: '1' }), 'a').files).toEqual({ b: '1', mine: 'new' });
  });
});
