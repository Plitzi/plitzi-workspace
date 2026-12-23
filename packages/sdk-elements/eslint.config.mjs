import sharedConfig from '../sdk-shared/eslint.config.mjs';
import tsEslint from 'typescript-eslint';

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
    // One size in every settings panel: a field without it is drawn at the kit's own, 36 px beside its neighbours' 26.
    files: ['src/**/Settings.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXOpeningElement[name.name=/^(Input|Select|Select2|Checkbox|TextArea|Switch)$/]:not(:has(> JSXAttribute[name.name='size'][value.value='xs']))",
          message: 'A settings field is size="xs", as the rest of the panel.'
        }
      ]
    }
  }
);
