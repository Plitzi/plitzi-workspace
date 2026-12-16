import { describe, expect, it } from 'vitest';

import type { SpaceSpec } from './index';
import type { SchemaVariable } from '@plitzi/sdk-shared';

/**
 * The shapes a project writes its variables in, held by the types: a `@ts-expect-error` below that stops being an
 * error fails the typecheck — a type loosened again is caught here, before a project writes a colour the builder cannot
 * show or a number as text.
 */
type Variables = NonNullable<SpaceSpec['variables']>;

const colourPerScheme: Variables = { color: { ink: { default: '#000000', dark: '#ffffff' } } };
// @ts-expect-error — a colour is an object of its schemes, never a bare value
const colourBare: Variables = { color: { ink: '#000000' } };

const shadowPerScheme: Variables = { shadow: { lift: { default: '0 1px 2px #ccc', dark: '0 1px 2px #000' } } };
const spacingText: Variables = { spacing: { gap: '8px' } };
// @ts-expect-error — a CSS value is text: "8px", never 8
const spacingNumber: Variables = { spacing: { gap: 8 } };
// @ts-expect-error — a scheme is default, light or dark
const schemeUnknown: Variables = { shadow: { lift: { darkMode: '0 1px 2px #000' } } };

const ageNumber: SchemaVariable = { name: 'age', category: 'c', type: 'number', value: 5, subValues: [] };
// @ts-expect-error — a number variable holds a number
const ageText: SchemaVariable = { name: 'age', category: 'c', type: 'number', value: '5', subValues: [] };
// @ts-expect-error — a switch holds its state, a boolean
const switchText: SchemaVariable = { name: 'beta', category: 'c', type: 'switch', value: 'true', subValues: [] };
// @ts-expect-error — a type is one of SCHEMA_VARIABLE_TYPES
const typeUnknown: SchemaVariable = { name: 'age', category: 'c', type: 'integer', value: 5, subValues: [] };

describe('the variable types a project writes', () => {
  it('take each shape the space keeps', () => {
    // At run time the values are what they are: the test is the typecheck above.
    expect([colourPerScheme, shadowPerScheme, spacingText, ageNumber]).toHaveLength(4);
    expect([colourBare, spacingNumber, schemeUnknown, ageText, switchText, typeUnknown]).toHaveLength(6);
  });
});
