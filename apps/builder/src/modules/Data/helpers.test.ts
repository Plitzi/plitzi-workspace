import { describe, expect, it } from 'vitest';

import { filesLabel } from './helpers';

describe('the Data panel’s header', () => {
  it('says how many files the data holds, one and none said as words', () => {
    expect(filesLabel(7)).toBe('7 files');
    expect(filesLabel(1)).toBe('1 file');
    expect(filesLabel(0)).toBe('no files');
  });
});
