import { describe, expect, it } from 'vitest';

import { releaseNotes } from './releaseNotes.mjs';

const CHANGELOG = `# @plitzi/cli

## 0.2.0

### Minor Changes

- 59c8e7d: ## Shared

  - **The mark**: drawn again,
    in three pieces.

  ## Elements
  - **A link**: follows the reader.

- e64c75c: One line of its own

### Patch Changes

- Updated dependencies [59c8e7d]
  - @plitzi/sdk-authoring@0.2.0

## 0.1.0

### Patch Changes

- Updated dependencies [59c8e7d]
  - @plitzi/sdk-authoring@0.1.0
`;

describe('releaseNotes', () => {
  it('says what the version changed, without commits, bump headings or dependencies', () => {
    expect(releaseNotes(CHANGELOG, '0.2.0')).toBe(
      [
        '## Shared',
        '',
        '- **The mark**: drawn again,',
        '  in three pieces.',
        '',
        '## Elements',
        '- **A link**: follows the reader.',
        '',
        'One line of its own'
      ].join('\n')
    );
  });

  it('has nothing to say of a version that only bumped dependencies, nor of one it does not list', () => {
    expect(releaseNotes(CHANGELOG, '0.1.0')).toBeUndefined();
    expect(releaseNotes(CHANGELOG, '0.2')).toBeUndefined();
  });
});
