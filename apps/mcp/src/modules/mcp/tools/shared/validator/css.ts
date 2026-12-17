import { checkStyleVarRefs, checkVarRefs } from './context';
import { ambiguousShorthands, expandShorthand, isCssProperty, suggestCssProperty } from '../../../catalogs';

import type { ValidationCtx } from './context';
import type { DefinitionSlotPatch } from '../../operations';

const VENDOR_PREFIX = /^-(?:webkit|moz|ms|o)-/;

// Accepts a patch map too: a null value marks a property for removal (patchDefinition), which needs no key/value
// validation, so it is dropped before checking.
export const checkCss = (
  css: Record<string, string | number | null> | undefined,
  path: string,
  ctx: ValidationCtx
): void => {
  if (!css) {
    return;
  }

  const declared: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(css)) {
    if (value !== null) {
      declared[key] = value;
    }
  }

  // A shorthand whose longhands a bare var() hides is refused as authoring refuses it: expanded, it was a guess.
  for (const ambiguous of ambiguousShorthands(declared)) {
    ctx.errors.push({
      code: 'bad-value',
      path: `${path}.${ambiguous.property}`,
      message: `"${ambiguous.property}: ${ambiguous.value}" cannot be expanded: what the variable holds decides which longhand it is`,
      hint: `Name the longhand it is: ${ambiguous.fix}`
    });
  }

  // Expand shorthands first (border, padding, overflow, transition…) so they validate as their longhand keys —
  // matching what persistence stores.
  for (const [key, value] of Object.entries(expandShorthand(declared))) {
    if (!isCssProperty(key)) {
      // A prefixed property whose standard one is in the vocabulary is that one: browsers read it unprefixed.
      const unprefixed = key.replace(VENDOR_PREFIX, '');
      const suggestion = unprefixed !== key && isCssProperty(unprefixed) ? unprefixed : suggestCssProperty(key);
      ctx.errors.push({
        code: 'bad-value',
        path: `${path}.${key}`,
        message: `"${key}" is not in Plitzi's style vocabulary — the properties the style inspector edits`,
        hint: suggestion
          ? `Use the kebab-case key "${suggestion}"`
          : `Standard CSS outside the vocabulary goes in the space's customCss (patchSettings), under the class: \`.my-class { ${key}: … }\`. plitzi://css-properties lists the vocabulary`
      });
    }

    if (typeof value === 'string') {
      checkStyleVarRefs(value, `${path}.${key}`, ctx);
      checkVarRefs(value, `${path}.${key}`, ctx);
    }
  }
};

// Accepts both the full DefinitionSlotInput (upsert) and DefinitionSlotPatch (patch, with null removals) — the
// latter is the wider type, and checkCss tolerates the nulls.
export const checkSlotCss = (slot: DefinitionSlotPatch, path: string, ctx: ValidationCtx): void => {
  checkCss(slot.desktop, `${path}.desktop`, ctx);
  checkCss(slot.tablet, `${path}.tablet`, ctx);
  checkCss(slot.mobile, `${path}.mobile`, ctx);
  for (const [state, dm] of Object.entries(slot.states ?? {})) {
    checkCss(dm.desktop, `${path}.states.${state}.desktop`, ctx);
    checkCss(dm.tablet, `${path}.states.${state}.tablet`, ctx);
    checkCss(dm.mobile, `${path}.states.${state}.mobile`, ctx);
  }

  for (const [name, dm] of Object.entries(slot.variants ?? {})) {
    checkCss(dm.desktop, `${path}.variants.${name}.desktop`, ctx);
    checkCss(dm.tablet, `${path}.variants.${name}.tablet`, ctx);
    checkCss(dm.mobile, `${path}.variants.${name}.mobile`, ctx);
  }
};
