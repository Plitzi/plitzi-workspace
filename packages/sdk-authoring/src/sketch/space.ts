import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { Schema, Style } from '@plitzi/sdk-shared';

/**
 * What of the space a sketch is checked against — never written to: its tokens by name (colours with the value they
 * read in the light scheme, shadows, spacing), its fonts, its classes and its components with their props.
 */
export type SketchSpace = {
  colors: Record<string, string>;
  shadows: ReadonlySet<string>;
  /** The spacing scale, in pixels, by token name. */
  spacing: Record<string, number>;
  fonts: ReadonlySet<string>;
  classes: ReadonlySet<string>;
  components: Record<string, { label: string; props: readonly string[] }>;
};

/** A token's value as the light scheme reads it. */
const lightValue = (value: unknown): string | undefined => {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (isRecord(value)) {
    const read = value.light ?? value.default;

    return typeof read === 'string' ? read : undefined;
  }

  return undefined;
};

const pixels = (value: string | undefined): number | undefined => {
  const match = value === undefined ? null : /^(-?\d+(?:\.\d+)?)(px)?$/.exec(value.trim());

  return match ? Number(match[1]) : undefined;
};

/** The space a sketch of it is checked against, read off its two documents. */
export const sketchSpaceOf = (
  schema: Pick<Schema, 'components'>,
  style: Pick<Style, 'variables' | 'fonts' | 'platform'>
): SketchSpace => {
  const colors: Record<string, string> = {};
  for (const [name, value] of Object.entries(style.variables.color ?? {})) {
    const read = lightValue(value);
    if (read !== undefined) {
      colors[name] = read;
    }
  }

  const spacing: Record<string, number> = {};
  for (const [name, value] of Object.entries(style.variables.spacing ?? {})) {
    const read = pixels(lightValue(value));
    if (read !== undefined) {
      spacing[name] = read;
    }
  }

  const fonts = new Set<string>([
    ...(style.fonts ?? []).map(font => font.family),
    ...Object.keys(style.variables.custom ?? {})
  ]);
  const classes = new Set<string>(Object.values(style.platform).flatMap(items => Object.keys(items)));
  const components = Object.fromEntries(
    Object.values(schema.components).map(component => [
      component.id,
      { label: component.label ?? component.id, props: Object.keys(component.props ?? {}) }
    ])
  );

  return { colors, shadows: new Set(Object.keys(style.variables.shadow ?? {})), spacing, fonts, classes, components };
};

const kebab = (name: string): string => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

/** The space's classes, each with its own rules at desktop width as CSS reads them: what a converted look is matched to. */
export const sketchSpaceClassesOf = (platform: Style['platform']): Record<string, Record<string, string | number>> =>
  Object.fromEntries(
    Object.values(platform.desktop)
      .filter(item => item.type === 'class')
      .map(item => [
        item.name,
        Object.fromEntries(
          Object.entries(
            (Object.hasOwn(item.attributes, 'base') ? item.attributes.base.default : undefined) ?? {}
          ).flatMap(([property, value]) =>
            typeof value === 'string' || typeof value === 'number' ? [[kebab(property), value]] : []
          )
        )
      ])
  );
