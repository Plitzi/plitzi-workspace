import sharedConfig from '../sdk-shared/eslint.config.mjs';
import tsEslint from 'typescript-eslint';

// The builder's canvas is a frame, whose nodes are of the frame's classes: such a check says no there, and the element
// works on the page and not on the canvas.
const otherWindows = {
  selector: "BinaryExpression[operator='instanceof'][right.name=/^(Node|Element|Document|HTML[A-Za-z]*|SVG[A-Za-z]*)$/]",
  message:
    "False for a node of the builder's canvas, which is another window: use isNodeTarget, elementOf, isHtmlElement or " +
    'isHtmlTag (@plitzi/sdk-shared/helpers).'
};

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
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', otherWindows] }
  },
  {
    // One size in every settings panel: a field without it is drawn at the kit's own, 36 px beside its neighbours' 26.
    files: ['src/**/Settings.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        otherWindows,
        {
          selector:
            "JSXOpeningElement[name.name=/^(Input|Select|Select2|Checkbox|TextArea|Switch)$/]:not(:has(> JSXAttribute[name.name='size'][value.value='xs']))",
          message: 'A settings field is size="xs", as the rest of the panel.'
        }
      ]
    }
  }
);
