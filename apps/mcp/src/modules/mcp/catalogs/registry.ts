import { elementCatalog } from '@plitzi/sdk-authoring';

import type { ElementSemantics } from '@plitzi/sdk-authoring';
import type { ComponentCatalog } from '@plitzi/sdk-kernel/types';
import type { Schema } from '@plitzi/sdk-shared';

export interface TypePropInfo {
  valueTypes: string[];
  examples: unknown[];
}

/** Where a type's semantics came from: a Plitzi 'builtin' (curated), a 'plugin' (custom element, from the
 *  `authoring.components` adapter), or 'unknown' (observed in the schema but neither knows it — label only). */
export type TypeSource = 'builtin' | 'plugin' | 'unknown';

export interface TypeInfo {
  count: number;
  /** Human name of the type (e.g. "Api Container"). */
  label?: string;
  /** What the type is FOR — so an agent picks the right one. */
  description?: string;
  /** Grouping (provider, structure, media, form, advanced…). */
  category?: string;
  source: TypeSource;
  subTypes: string[];
  slots: string[];
  props: Record<string, TypePropInfo>;
  /** The type's intrinsic base CSS before any class is attached (e.g. `text` → `{ display: 'inline' }`). Style
   *  against this starting point rather than assuming `display: block`. */
  defaultStyle?: Record<string, string>;
}

export interface TypeRegistry {
  note: string;
  styleVariableCategories: string[];
  templateSyntax: { schemaVariable: string; styleVariable: string };
  types: Record<string, TypeInfo>;
}

// Layer semantic + machine-readable metadata onto a type. The per-space component catalog (default sdk-elements
// types ∪ this space's plugin types) is authoritative and takes precedence: it carries the type's FULL attribute
// set and style selectors — so a type is known even with zero instances placed, and `source` follows the catalog's
// `custom` flag. The element catalogue read off the SDK's own declarations is the fallback for the no-adapter MCP
// role. Mutates in place.
const enrichType = (typeName: string, info: TypeInfo, catalog: ComponentCatalog | undefined): void => {
  const entry = catalog?.[typeName];
  if (entry) {
    info.label = entry.label ?? info.label;
    if (entry.description !== undefined) {
      info.description = entry.description;
    }

    if (entry.category !== undefined) {
      info.category = entry.category;
    }

    info.source = entry.custom ? 'plugin' : 'builtin';
    if (entry.defaultStyle && Object.keys(entry.defaultStyle).length > 0) {
      info.defaultStyle = entry.defaultStyle;
    }

    for (const attr of entry.attributes ?? []) {
      info.props[attr] ??= { valueTypes: [], examples: [] };
    }

    for (const slot of entry.styleSelectors ?? []) {
      if (!info.slots.includes(slot)) {
        info.slots.push(slot);
      }
    }

    return;
  }

  const builtin = elementCatalog[typeName] as ElementSemantics | undefined;
  if (builtin) {
    info.label = builtin.label;
    info.description = builtin.description;
    info.category = builtin.category;
    info.source = 'builtin';
  }
};

// Only small scalars are kept as prop examples: a long string (e.g. a base64 blockJsx contentCache is thousands
// of chars) or a whole array/object bloats the type registry — which rides in the cold-start primer — for no
// discovery value. The valueType is still recorded, so the shape is preserved without the payload.
const EXAMPLE_MAX_LENGTH = 80;

const isCompactExample = (value: unknown): boolean => {
  if (typeof value === 'string') {
    return value.length <= EXAMPLE_MAX_LENGTH;
  }

  return typeof value === 'number' || typeof value === 'boolean';
};

const NOTE =
  'Element types and their props/slots are observed from the elements that already exist in this space — ' +
  'they are ground truth, never inferred. Each type also carries a `label`, `description` (what it is FOR) and ' +
  '`category`, plus a `source`: "builtin" (a Plitzi element), "plugin" (a custom element added via a plugin), or ' +
  '"unknown" (observed but undescribed — label only). Use the description to pick the right type (e.g. ' +
  'apiContainer fetches backend data, link navigates between pages). Props list the attribute keys seen on each ' +
  'type with example values. Slots are the styleSelectors keys seen on each type (target them via ' +
  'element.style.slots). `defaultStyle` (when present) is the intrinsic base CSS of the type BEFORE any class is ' +
  'attached — the real starting point, so account for it and never assume `display: block` (e.g. `text` is ' +
  '`display: inline`; wrap or override it explicitly if you need block/flex layout). CSS in definitions must use ' +
  'the kebab-case keys of plitzi://css-properties. Reference schema variables in props via {{name}} and style variables in ' +
  'CSS via var(--name).';

export const buildTypeRegistry = (schema: Schema, catalog?: ComponentCatalog): TypeRegistry => {
  const types: Record<string, TypeInfo> = {};

  for (const el of Object.values(schema.flat)) {
    const typeName = el.definition.type;
    const info = (types[typeName] ??= { count: 0, source: 'unknown', subTypes: [], slots: [], props: {} });
    info.count += 1;

    // Fallback label from the instance, used only when neither the built-in dictionary nor the plugin catalog
    // names the type. Instance labels are user-editable, so the first non-empty one is a best-effort hint.
    if (!info.label && typeof el.definition.label === 'string' && el.definition.label !== '') {
      info.label = el.definition.label;
    }

    const subType = el.attributes.subType;
    if (typeof subType === 'string' && !info.subTypes.includes(subType)) {
      info.subTypes.push(subType);
    }

    for (const slot of Object.keys(el.definition.styleSelectors)) {
      if (!info.slots.includes(slot)) {
        info.slots.push(slot);
      }
    }

    for (const [key, value] of Object.entries(el.attributes)) {
      if (key === 'subType') {
        continue;
      }

      const prop = (info.props[key] ??= { valueTypes: [], examples: [] });
      const valueType = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
      if (!prop.valueTypes.includes(valueType)) {
        prop.valueTypes.push(valueType);
      }

      if (prop.examples.length < 3 && isCompactExample(value) && value !== '' && !prop.examples.includes(value)) {
        prop.examples.push(value);
      }
    }
  }

  // Catalog types with no instance placed yet are still valid types the agent can use — surface them so the
  // registry (and the validation that reads it) is not limited to what already exists in the space.
  for (const typeName of Object.keys(catalog ?? {})) {
    types[typeName] ??= { count: 0, source: 'unknown', subTypes: [], slots: [], props: {} };
  }

  for (const [typeName, info] of Object.entries(types)) {
    enrichType(typeName, info, catalog);
    info.subTypes.sort();
    info.slots.sort();
  }

  return {
    note: NOTE,
    styleVariableCategories: ['color', 'spacing', 'shadow', 'custom'],
    templateSyntax: { schemaVariable: '{{name}}', styleVariable: 'var(--name)' },
    types
  };
};

/** The registry as an index: which types the space uses and how often, and the rest there is by what it is for. */
export interface TypeIndex {
  /** The types on its pages, each by how many. */
  used: Record<string, number>;
  /** Its plugins' types, each by what it is for: no catalogue but this space's describes them. */
  plugins?: Record<string, string>;
  /** Every other type it may use, by category. */
  available: Record<string, string[]>;
}

export const typeIndexOf = ({ types }: TypeRegistry): TypeIndex => {
  const used: Record<string, number> = {};
  const plugins: Record<string, string> = {};
  const available: Record<string, string[]> = {};
  for (const [type, { count, source, description, label, category }] of Object.entries(types)) {
    if (source === 'plugin') {
      plugins[type] = description ?? label ?? '';
    }

    if (count > 0) {
      used[type] = count;
    } else if (source !== 'plugin') {
      (available[category ?? 'other'] ??= []).push(type);
    }
  }

  return { used, ...(Object.keys(plugins).length > 0 ? { plugins } : {}), available };
};
