import { describe, expect, it } from 'vitest';

import { pageSchemaOf } from './pageSchema';

import type { SketchObject, SketchPage } from '../model';

const object = (overrides: Partial<SketchObject>): SketchObject => ({
  id: 'title',
  kind: 'heading',
  x: 10,
  y: 20,
  width: 300,
  height: 60,
  rotation: 0,
  z: 1,
  text: 'Simple pricing',
  classes: '',
  look: {},
  ...overrides
});

const page = (objects: SketchObject[]): SketchPage => ({
  id: 'pricing',
  title: 'Pricing',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  objects
});

const defaultsOf = (type: string) =>
  type === 'heading' ? { label: 'Heading', attributes: { content: 'Heading', subType: 'h1' } } : undefined;

describe('a page as the space’s elements', () => {
  it('is a container at the page’s size holding each object as its element kind, in order', () => {
    const { rootId, flat } = pageSchemaOf(
      page([object({}), object({ id: 'cta', kind: 'button', text: 'Start' }), object({ id: 'blob', kind: 'shape' })]),
      defaultsOf
    );

    expect(rootId).toBe('pricing');
    expect(flat.pricing.definition).toMatchObject({
      type: 'container',
      rootId: 'pricing',
      items: ['title', 'cta', 'blob']
    });
    expect(flat.title).toMatchObject({
      attributes: { content: 'Simple pricing', subType: 'h2' },
      definition: { type: 'heading', label: 'Heading', rootId: 'pricing', parentId: 'pricing' }
    });
    expect(flat.cta.attributes).toMatchObject({ content: 'Start' });
    expect(flat.blob.definition.type).toBe('container');
  });

  it('wears the space’s classes an object names', () => {
    const { flat } = pageSchemaOf(page([object({ classes: ' hero-title  display ' })]), defaultsOf);

    expect(flat.title.definition.styleSelectors.base).toBe('hero-title  display');
  });

  it('places each object over what its classes say, turned and layered as the sketch has it', () => {
    const { css } = pageSchemaOf(page([object({ rotation: -6, z: 3 })]), defaultsOf);

    expect(css).toContain('[data-plitzi-el="pricing"]{position:relative!important;width:1440px!important');
    expect(css).toContain(
      '[data-plitzi-el="title"]{position:absolute!important;left:10px!important;top:20px!important;width:300px!important'
    );
    expect(css).toContain('z-index:3!important;transform:rotate(-6deg)!important');
  });

  it('paints a look of colours and tokens, and refuses a value that would break out of its rule', () => {
    const painted = pageSchemaOf(
      page([object({ look: { fill: 'var(--primary)', color: '#fff', fontSize: 64, radius: 16 } })]),
      defaultsOf
    ).css;
    const smuggled = pageSchemaOf(page([object({ look: { fill: 'red;} body{display:none' } })]), defaultsOf).css;

    expect(painted).toContain('background:var(--primary)!important;color:#fff!important;font-size:64px!important');
    expect(painted).toContain('border-radius:16px!important');
    expect(smuggled).not.toContain('display:none');
    expect(smuggled).not.toContain('background:');
  });

  it('leaves out an object whose name its markup could not carry', () => {
    const { flat, css } = pageSchemaOf(page([object({ id: '1-bad"name' }), object({ id: 'ok' })]), defaultsOf);

    expect(Object.keys(flat)).toEqual(['pricing', 'ok']);
    expect(css).not.toContain('bad');
  });
});
