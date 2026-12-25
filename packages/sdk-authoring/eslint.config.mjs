import sharedConfig from '../sdk-shared/eslint.config.mjs';
import tsEslint from 'typescript-eslint';

/** What a page has and the page around it has too: read as a global, a journey played in the builder reads the builder. */
const PAGE_GLOBALS = [
  'document',
  'location',
  'innerWidth',
  'innerHeight',
  'scrollX',
  'scrollY',
  'getComputedStyle',
  'requestAnimationFrame',
  'Node',
  'Element',
  'HTMLElement',
  'HTMLInputElement',
  'KeyframeEffect',
  'DataTransfer',
  'Event',
  'File'
];

export default tsEslint.config(
  {
    extends: [sharedConfig],
    languageOptions: {
      parserOptions: {
        projectService: {
          defaultProject: './tsconfig.json'
        },
        tsconfigRootDir: import.meta.dirname
      }
    }
  },
  {
    files: ['src/testing/{e2e,frame}/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...PAGE_GLOBALS.map(name => ({
          name,
          message: "Read it from the page's own window: `view`, or the element's `ownerDocument.defaultView`."
        }))
      ]
    }
  }
);
