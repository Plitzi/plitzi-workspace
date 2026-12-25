import { isValidElementId } from '@plitzi/sdk-schema';
import { invalidParams, missingRequiredParams, reconcileParams } from '@plitzi/sdk-shared/authoring';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { AuthoringError } from './codes';
import { didYouMean } from './suggest';

import type {
  BindingSpec,
  ComponentSpec,
  ElementSpec,
  ElementStyleSpec,
  LayoutSpec,
  PageFolderSpec,
  PageSpec,
  SpaceSpec,
  StepSpec
} from './types';
import type { ParamSpec } from '@plitzi/sdk-shared/authoring';

/**
 * The shape checks that stand between a declaration and the document.
 *
 * TypeScript says all of this to an author who has it — and not to one writing JavaScript, generating JSON, or
 * reaching for a cast. Those still reach `authorSpace`, and a key it does not know or a value outside a list is
 * written into the document, where nothing reads it and nothing reports it. So every field is held here to the same
 * vocabulary the types declare, and a refusal names what was meant.
 */

/** Every field each spec takes. `guard.test.ts` holds each list to its type, so a new field cannot be forgotten here. */
export const SPACE_SPEC_KEYS = [
  'name',
  'permanentUrl',
  'variables',
  'classes',
  'elements',
  'schemaVariables',
  'customCss',
  'keyframes',
  'notifications',
  'computed',
  'formats',
  'flags',
  'channels',
  'redirects',
  'settings',
  'rsc',
  'mode',
  'theme',
  'fonts',
  'pageFolders',
  'layouts',
  'components',
  'pages',
  'tests'
] as const satisfies readonly (keyof SpaceSpec)[];

export const COMPONENT_SPEC_KEYS = [
  'id',
  'label',
  'folder',
  'props',
  'slots',
  'root'
] as const satisfies readonly (keyof ComponentSpec)[];

export const PAGE_SPEC_KEYS = [
  'name',
  'id',
  'slug',
  'type',
  'unavailableWhen',
  'isDefault',
  'seoTitle',
  'seoDescription',
  'robots',
  'structuredData',
  'seoImage',
  'seoImageAlt',
  'seoType',
  'notFound',
  'documentScroll',
  'accessLevel',
  'access',
  'unauthorizedRedirect',
  'whenRefused',
  'tenant',
  'folder',
  'layout',
  'css',
  'selector',
  'class',
  'flows',
  'flag',
  'nav',
  'quiet',
  'body'
] as const satisfies readonly (keyof PageSpec)[];

export const LAYOUT_SPEC_KEYS = [
  'id',
  'label',
  'folder',
  'tenant',
  'layout',
  'attributes',
  'css',
  'states',
  'selector',
  'class',
  'bind',
  'flows',
  'body'
] as const satisfies readonly (keyof LayoutSpec)[];

export const ELEMENT_SPEC_KEYS = [
  'type',
  'id',
  'attributes',
  'from',
  'as',
  'row',
  'variant',
  'css',
  'selector',
  'states',
  'class',
  'slots',
  'bind',
  'visible',
  'flows',
  'runtime',
  'defer',
  'loadStrategy',
  'anchor',
  'motion',
  'flag',
  'quiet',
  'children',
  'meta'
] as const satisfies readonly (keyof ElementSpec)[];

export const BINDING_SPEC_KEYS = [
  'to',
  'source',
  'category',
  'transformers',
  'when',
  'enabled'
] as const satisfies readonly (keyof BindingSpec)[];

export const STEP_SPEC_KEYS = [
  'id',
  'type',
  'action',
  'title',
  'params',
  'preview',
  'on',
  'when',
  'enabled',
  'whileRunning'
] as const satisfies readonly (keyof StepSpec)[];

export const PAGE_FOLDER_SPEC_KEYS = [
  'id',
  'name',
  'slug',
  'parent',
  'tenant'
] as const satisfies readonly (keyof PageFolderSpec)[];

export const ELEMENT_STYLE_SPEC_KEYS = [
  'base',
  'states',
  'variants',
  'ancestors',
  'pseudos',
  'conditions',
  'slots'
] as const satisfies readonly (keyof ElementStyleSpec)[];

export const RUNTIMES = ['server', 'client', 'shared'] as const;
export const LOAD_STRATEGIES = ['eager', 'lazy', 'visible'] as const;
export const BINDING_CATEGORIES = ['attributes', 'style', 'initialState'] as const;
export const ACCESS_LEVELS = ['public', 'authenticated'] as const;
export const STEP_TYPES = ['trigger', 'globalCallback', 'callback', 'utility'] as const;

/**
 * Refuses a field the spec does not take, naming the one it probably meant. `hint` is said after it — for the field
 * written, when it depends on which one: a hint about one field is noise about every other.
 */
export function assertKnownKeys(
  value: unknown,
  keys: readonly string[],
  where: string,
  hint: string | ((key: string) => string) = ''
): asserts value is Record<string, unknown> {
  if (!isRecord(value)) {
    throw new AuthoringError('element-shape', `${where} is ${value === null ? 'null' : typeof value}, not an object.`);
  }

  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      throw new AuthoringError(
        'unknown-field',
        `${where} has "${key}", which it does not take${didYouMean(key, keys) || '.'} It takes ${keys.join(', ')}.${typeof hint === 'string' ? hint : hint(key)}`
      );
    }
  }
}

/** Refuses an id nothing can name: empty, or with characters a template or a selector cannot carry. */
export const assertId = (id: unknown, where: string): void => {
  if (id === undefined) {
    return;
  }

  if (typeof id !== 'string' || !isValidElementId(id)) {
    throw new AuthoringError(
      'id-invalid',
      `${where}: the id ${JSON.stringify(id)} is not one a binding, a template or a test can name. Use a letter first, then letters, digits, "-" and "_" — like "hero-title".`
    );
  }
};

/**
 * A binding's own shape: the two fields it cannot be written without, and no field it ignores. What the binding
 * means — its category, its transformers, its templates — is `lintSpace`'s to read in the written document.
 */
export const assertBindingShape = (binding: unknown, where: string): void => {
  assertKnownKeys(binding, BINDING_SPEC_KEYS, `${where}: a binding`);
  const { to, source } = binding;
  if (typeof to !== 'string' || to.trim() === '') {
    throw new AuthoringError(
      'binding-shape',
      `${where}: a binding has no \`to\` — the attribute, style property or state key it writes.`
    );
  }

  if (typeof source !== 'string' || source.trim() === '') {
    throw new AuthoringError(
      'binding-shape',
      `${where}: the binding of "${to}" has no \`source\` — where its value comes from ('posts.title').`
    );
  }
};

/**
 * A step's or a transformer's params against the catalog that declares them: an unknown key when the set is closed,
 * a value of the wrong type or outside its options, a required one left out. The first problem, in words, or nothing.
 */
export const paramIssue = (
  params: Record<string, unknown> | undefined,
  spec: { strictParams?: boolean; params?: ParamSpec },
  where: string
): string | undefined => {
  const declared = spec.params ?? {};
  const provided = params ?? {};
  const names = Object.keys(declared);
  if (spec.strictParams) {
    const unknown = Object.keys(provided).find(key => !names.includes(key));
    if (unknown !== undefined) {
      return `${where} has the param "${unknown}", which it does not take${didYouMean(unknown, names) || '.'} It takes ${names.length > 0 ? names.join(', ') : 'none'}.`;
    }
  }

  // Read as the runtime reads them: with the defaults of what was left out filled in, since a param that applies only
  // when another is on (`autoDismissTimeout` under `autoDismiss`) applies when that one is on by default.
  const effective = reconcileParams(provided, declared, false);
  const invalid = invalidParams(provided, effective, declared).at(0);
  if (invalid) {
    const value = provided[invalid.key];
    const suggestion = typeof value === 'string' && invalid.options ? didYouMean(value, invalid.options) : '';

    return invalid.options
      ? `${where}: "${invalid.key}" is ${JSON.stringify(value)}${suggestion || '.'} It is one of ${invalid.options.map(option => `'${option}'`).join(', ')}.`
      : `${where}: "${invalid.key}" is ${JSON.stringify(value)} (${invalid.got}), and it takes a ${invalid.expected}.`;
  }

  const missing = missingRequiredParams(provided, effective, declared).at(0);

  return missing === undefined ? undefined : `${where} needs "${missing}": ${declared[missing].description}`;
};
