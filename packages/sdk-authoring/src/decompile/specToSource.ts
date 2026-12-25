import { declaresAttribute, defaultAttributes, defaultLabel } from '../elements';
import * as factories from '../elements/elements';
import { slugify } from '../schema/ids';
import { isRuleSetSpec, isStyleDeclaration } from '../style';
import { camel, deepEqual, keyLiteral, literal, RESERVED, withSuffix } from './literal';

import type { ComponentSpec, ElementSpec, LayoutSpec, PageSpec, SpaceSpec } from '../schema';
import type { StyleDeclaration, StyleSpec } from '../style';

/**
 * A {@link SpaceSpec}, written out as the TypeScript a person would have written.
 *
 * Every element is a call to its factory — `heading('Hi', { subType: 'h2' })` — with the attributes its type
 * already defaults to left out, because the factory puts them back. A class something names becomes a `styles()`
 * declaration next to the space and is named by variable, so a typo is a compile error rather than an unstyled
 * element. The output is valid but unformatted: run it through the project's formatter.
 */

export interface SpecSourceOptions {
  /** What the space is exported as: `export const <exportName>: SpaceSpec`. */
  exportName: string;
  /** Where the authoring surface is imported from. */
  packageName?: string;
  /**
   * One file per page and per layout, beside one for the shared classes, instead of a single file. What a space of
   * thousands of elements wants: a page is then something one can open.
   */
  split?: boolean;
  /**
   * What a split file's import of another one ends in: nothing for a bundler, which resolves `./styles` itself; `.ts`
   * for a project Node runs by stripping the types, which imports a file by its name (`plitzi create --from`).
   */
  importExtension?: '' | '.ts';
}

/** Source files by path, relative to wherever they are written. The space itself is `index.ts`. */
export type SpecSourceFiles = Record<string, string>;

/**
 * Every field of an element spec, in the order the emitter writes them.
 *
 * The emitter is only as current as this list: a field `ElementSpec` gains and this does not name is a field every
 * export drops without a word. `specFields.test.ts` refuses to compile until it is listed here — and once it is, it is
 * written like any other, so growing the authoring surface needs nothing more from the emitter than this line.
 */
export const ELEMENT_FIELDS = [
  'type',
  'id',
  'attributes',
  'class',
  'css',
  'states',
  'selector',
  'variant',
  'slots',
  'bind',
  'from',
  'as',
  'row',
  'visible',
  'flows',
  'runtime',
  'defer',
  'loadStrategy',
  'anchor',
  'motion',
  'flag',
  'quiet',
  'meta',
  'children'
] as const satisfies readonly (keyof ElementSpec)[];

/** The same guarantee for the space itself, in the order its fields are written. */
export const SPACE_FIELDS = [
  'name',
  'permanentUrl',
  'mode',
  'theme',
  'variables',
  'fonts',
  'elements',
  'classes',
  'schemaVariables',
  'settings',
  'computed',
  'formats',
  'flags',
  'channels',
  'customCss',
  'keyframes',
  'notifications',
  'rsc',
  'pageFolders',
  'redirects',
  'layouts',
  'components',
  'pages',
  'tests'
] as const satisfies readonly (keyof SpaceSpec)[];

/** The fields that are not attributes. An attribute sharing one of these names cannot be written flat. */
const AUTHORING_FIELDS = new Set<string>(ELEMENT_FIELDS.filter(field => field !== 'type' && field !== 'attributes'));

/** Written by the factory call itself rather than as a prop: the type is the factory, the rest have their own place. */
const STRUCTURAL_FIELDS = new Set<string>(['type', 'id', 'attributes', 'meta', 'children']);

const FACTORY_NAMES = new Set(Object.keys(factories));

/** A class's rules as a literal, with each ancestor keyed as `ancestorKey` writes it. */
const ruleSetLiteral = (rules: StyleSpec, ancestorKey: (name: string) => string): string => {
  if (!isRuleSetSpec(rules) || !rules.ancestors) {
    return literal(rules);
  }

  const entries = Object.entries(rules).flatMap(([key, inner]: [string, unknown]) => {
    if (inner === undefined) {
      return [];
    }

    if (key !== 'ancestors' || !rules.ancestors) {
      return [`${keyLiteral(key)}: ${literal(inner)}`];
    }

    const ancestors = Object.entries(rules.ancestors).map(([name, spec]) => `${ancestorKey(name)}: ${literal(spec)}`);

    return [`ancestors: { ${ancestors.join(', ')} }`];
  });

  return `{ ${entries.join(', ')} }`;
};

/** Names every declaration a file holds, so no two collide with each other or with what the file imports. */
class Names {
  private readonly taken = new Set<string>([...FACTORY_NAMES, ...RESERVED]);

  claim(base: string): string {
    const candidates = [base, `${base}Style`];
    for (const candidate of candidates) {
      if (!this.taken.has(candidate)) {
        this.taken.add(candidate);

        return candidate;
      }
    }

    let index = 2;
    while (this.taken.has(`${base}${index}`)) {
      index += 1;
    }

    this.taken.add(`${base}${index}`);

    return `${base}${index}`;
  }
}

/** What one file uses, so its imports are exactly that. */
class FileImports {
  readonly values = new Set<string>();

  readonly types = new Set<string>();

  readonly locals = new Map<string, Set<string>>();

  local(from: string, name: string): void {
    const names = this.locals.get(from) ?? new Set<string>();
    names.add(name);
    this.locals.set(from, names);
  }

  render(packageName: string): string {
    const sorted = (names: Set<string>): string => [...names].sort((a, b) => a.localeCompare(b)).join(', ');
    const groups = [
      this.values.size > 0 ? `import { ${sorted(this.values)} } from '${packageName}';` : '',
      [...this.locals]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([from, names]) => `import { ${sorted(names)} } from '${from}';`)
        .join('\n'),
      this.types.size > 0 ? `import type { ${sorted(this.types)} } from '${packageName}';` : ''
    ];

    return groups.filter(Boolean).join('\n\n');
  }
}

/** The most elements one file of a split export holds before its largest parts go to files of their own. */
const FILE_ELEMENTS = 24;

/** The fewest elements a part split off holds: a list of single rows stays in its file, never a file a row. */
const PART_ELEMENTS = 4;

/** How many elements an element is, with every one inside it — a component's instance one, its own tree elsewhere. */
const elementsIn = (spec: ElementSpec): number =>
  1 + (spec.children ?? []).reduce((sum, child) => sum + elementsIn(child), 0);

/**
 * The elements of a file's top level that go to files of their own: the largest first, until what stays holds
 * `FILE_ELEMENTS` at most — each part split the same way in its own file. A page of a few hundred elements was one file
 * of 4,934 lines every task of a run wrote in.
 */
const partsOf = (top: readonly ElementSpec[]): ElementSpec[] => {
  let left = top.reduce((sum, each) => sum + elementsIn(each), 0);
  const parts: ElementSpec[] = [];
  for (const each of [...top].sort((a, b) => elementsIn(b) - elementsIn(a))) {
    if (left <= FILE_ELEMENTS || elementsIn(each) < PART_ELEMENTS) {
      break;
    }

    parts.push(each);
    left -= elementsIn(each) - 1;
  }

  return parts;
};

class SourceWriter {
  private readonly names = new Names();

  /** Class name → the variable its `styles()` declaration is held in. */
  private readonly classVariables = new Map<string, string>();

  private readonly files: SpecSourceFiles = {};

  private readonly packageName: string;

  /** The folder of the file being written, from the space's root: where its imports of another file start. */
  private at = '';

  /** The elements written as a file of their own, split off the page or part that holds them (`partsOf`). */
  private readonly parts = new Set<ElementSpec>();

  /** Every file path given out, so two pages or two parts of one name are told apart. */
  private readonly paths = new Set<string>();

  constructor(
    private readonly spec: SpaceSpec,
    private readonly options: SpecSourceOptions
  ) {
    this.packageName = options.packageName ?? '@plitzi/sdk-authoring';
    this.names.claim(options.exportName);
  }

  /** Another file of the split export, as an import names it. */
  private relative(path: string): string {
    return `${path}${this.options.importExtension ?? ''}`;
  }

  /** A file of the export, by its path from the root, as the file being written imports it. */
  private importOf(path: string): string {
    const from = this.at === '' ? [] : this.at.split('/');
    const to = path.split('/');
    let shared = 0;
    while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) {
      shared += 1;
    }

    const up = from.length - shared;

    return this.relative(`${up === 0 ? './' : '../'.repeat(up)}${to.slice(shared).join('/')}`);
  }

  /** A path not given out yet: `base`, or `base-2`, `base-3`… */
  private freePath(base: string): string {
    let path = base;
    for (let index = 2; this.paths.has(path); index += 1) {
      path = `${base}-${String(index)}`;
    }

    this.paths.add(path);

    return path;
  }

  write(): SpecSourceFiles {
    const named = this.namedClasses();
    for (const name of named) {
      this.classVariables.set(name, this.names.claim(camel(name)));
    }

    const main = new FileImports();
    main.types.add('SpaceSpec');

    const styleFile = this.options.split ? new FileImports() : main;
    const declared = new Set<string>();
    const declarations = this.declarationOrder(named).map(name => {
      const declaration = this.classDeclaration(name, styleFile, declared);
      declared.add(name);

      return declaration;
    });

    const layouts = (this.spec.layouts ?? []).map(layout =>
      this.root(layout, 'LayoutSpec', main, `layouts/${layout.id}`)
    );
    const components = (this.spec.components ?? []).map(component => this.component(component, main));
    // A page's file is named as a person reads the page — `pages/monitor.ts` — never by its id: a space seeded from a
    // folder of panels came out as one `page-1.ts`.
    const pages = this.spec.pages.map(page =>
      this.root(
        page,
        'PageSpec',
        main,
        this.freePath(`pages/${slugify(page.name, '') || slugify(page.slug ?? page.type ?? '', 'home')}`)
      )
    );

    const classes = this.classesField(named, main);
    const written: Partial<Record<keyof SpaceSpec, string>> = {
      classes,
      layouts: layouts.length > 0 ? `[${layouts.join(', ')}]` : undefined,
      components: components.length > 0 ? `[${components.join(', ')}]` : undefined,
      pages: `[${pages.join(', ')}]`
    };
    const space = SPACE_FIELDS.flatMap(key => {
      const value = Object.hasOwn(written, key)
        ? written[key]
        : this.spec[key] === undefined
          ? undefined
          : literal(this.spec[key]);

      return value === undefined ? [] : [`${key}: ${value}`];
    });
    const body = `export const ${this.options.exportName}: SpaceSpec = { ${space.join(', ')} };`;

    if (this.options.split) {
      if (declarations.length > 0) {
        styleFile.values.add('styles');
        this.files['styles.ts'] =
          `${styleFile.render(this.packageName)}\n\n${declarations.map(line => `export ${line}`).join('\n\n')}\n`;
      }

      this.files['index.ts'] = `${main.render(this.packageName)}\n\n${body}\n`;
    } else {
      if (declarations.length > 0) {
        main.values.add('styles');
      }

      this.files['index.ts'] = `${main.render(this.packageName)}\n\n${[...declarations, body].join('\n\n')}\n`;
    }

    return this.files;
  }

  /** Every `class` the space writes — an element's, a slot's, a page's or a layout's — as it is written: a name or a list. */
  private forEachClassValue(visit: (value: unknown) => void): void {
    const walk = (element: ElementSpec): void => {
      visit(element.class);
      Object.values(element.slots ?? {}).forEach(visit);
      element.children?.forEach(walk);
    };

    for (const root of [...(this.spec.layouts ?? []), ...this.spec.pages]) {
      visit(root.class);
      root.body.forEach(walk);
    }

    (this.spec.components ?? []).forEach(component => walk(component.root));
  }

  /** The classes an element, a slot, a page or a layout names — the ones worth a variable. */
  private namedClasses(): Set<string> {
    const named = new Set<string>();
    this.forEachClassValue(value => {
      for (const name of Array.isArray(value) ? value : [value]) {
        if (typeof name === 'string') {
          named.add(name);
        }
      }
    });

    return new Set(Object.keys(this.spec.classes ?? {}).filter(name => named.has(name)));
  }

  /**
   * The space's `classes`: the ones nothing names, and — in the order the stylesheet lists them — every class that is
   * worn beside another on one element.
   *
   * Where two classes meet on an element and set the same property, the one later in the stylesheet wins. Authoring
   * writes `classes` first and the `styles()` declarations after, in the order the tree names them, which is not the
   * order they were read in; listing the stacked ones here, by their variable, keeps the winner the same.
   */
  private classesField(named: Set<string>, imports: FileImports): string | undefined {
    const stacked = this.stackedClasses();
    const entries = Object.entries(this.spec.classes ?? {}).flatMap(([name, value]) => {
      if (named.has(name)) {
        return stacked.has(name) ? [`${keyLiteral(name)}: ${this.classReference(name, imports, './styles')}`] : [];
      }

      return [`${keyLiteral(name)}: ${literal(this.rulesOf(name, value))}`];
    });

    return entries.length > 0 ? `{ ${entries.join(', ')} }` : undefined;
  }

  /** Every class that shares a selector with another — `class: ['panel-card', 'quota-panel']`. */
  private stackedClasses(): Set<string> {
    const stacked = new Set<string>();
    this.forEachClassValue(value => {
      if (Array.isArray(value)) {
        value.forEach(name => {
          if (typeof name === 'string') {
            stacked.add(name);
          }
        });
      }
    });

    return stacked;
  }

  /** A class's rules as `specFromSpace` wrote them — always a rule set, never a declaration it would have to name. */
  private rulesOf(name: string, value: StyleSpec | StyleDeclaration | undefined): StyleSpec {
    if (value && isStyleDeclaration(value)) {
      throw new Error(
        `The class "${name}" is a styles() declaration. specToSource writes the spec specFromSpace reads, whose classes are rule sets.`
      );
    }

    return value ?? {};
  }

  /**
   * The declarations in an order where each class comes after the ones it names as an ancestor, so the key can be
   * the ancestor's declaration — `[card.name]` — and a rename reaches it. Declaring them in another order does not
   * move anything in the stylesheet: that follows where the tree names them.
   */
  private declarationOrder(named: Set<string>): string[] {
    const order: string[] = [];
    const visiting = new Set<string>();
    const visit = (name: string): void => {
      if (order.includes(name) || visiting.has(name)) {
        return;
      }

      visiting.add(name);
      const rules = this.spec.classes?.[name];
      if (rules && !isStyleDeclaration(rules) && isRuleSetSpec(rules)) {
        Object.keys(rules.ancestors ?? {})
          .filter(ancestor => named.has(ancestor))
          .forEach(visit);
      }

      order.push(name);
    };

    named.forEach(visit);

    return order;
  }

  private classDeclaration(name: string, imports: FileImports, declared: Set<string>): string {
    const rules = this.rulesOf(name, this.spec.classes?.[name]);
    imports.values.add('styles');
    const ancestorKey = (ancestor: string): string => {
      const variable = this.classVariables.get(ancestor);

      return variable && declared.has(ancestor) ? `[${variable}.name]` : keyLiteral(ancestor);
    };

    return `const ${this.classVariables.get(name) ?? camel(name)} = styles(${literal(name)}, ${ruleSetLiteral(rules, ancestorKey)});`;
  }

  private classReference(value: unknown, imports: FileImports, stylesPath?: string): string {
    if (Array.isArray(value)) {
      return `[${value.map(name => this.classReference(name, imports, stylesPath)).join(', ')}]`;
    }

    if (typeof value !== 'string') {
      return literal(value);
    }

    const variable = this.classVariables.get(value);
    if (!variable) {
      return literal(value);
    }

    // Split, a class is named from a page, a layout or a part below the shared `styles.ts`, or from the space's own
    // `index.ts` beside it.
    if (this.options.split) {
      imports.local(stylesPath === undefined ? this.importOf('styles') : this.relative(stylesPath), variable);
    }

    return variable;
  }

  /**
   * A page or a layout: inline in the space, or — split — a file of its own the space imports.
   */
  private root(spec: PageSpec | LayoutSpec, type: 'PageSpec' | 'LayoutSpec', main: FileImports, path: string): string {
    const imports = this.options.split ? new FileImports() : main;
    const [at, partsFolder] = [this.at, this.partsFolder];
    if (this.options.split) {
      this.at = path.slice(0, path.lastIndexOf('/'));
      this.partsFolder = path;
      partsOf(spec.body).forEach(part => this.parts.add(part));
    }

    const { body, ...fields } = spec;
    const parts = Object.entries(fields).map(([key, value]) =>
      key === 'class' ? `class: ${this.classReference(value, imports)}` : `${keyLiteral(key)}: ${literal(value)}`
    );
    parts.push(`body: [${body.map(child => this.child(child, imports)).join(', ')}]`);
    const object = `{ ${parts.join(', ')} }`;
    [this.at, this.partsFolder] = [at, partsFolder];

    if (!this.options.split) {
      return object;
    }

    const variable = this.names.claim(withSuffix(camel(spec.id ?? path), type === 'PageSpec' ? 'Page' : 'Layout'));
    imports.types.add(type);
    this.files[`${path}.ts`] =
      `${imports.render(this.packageName)}\n\nexport const ${variable}: ${type} = ${object};\n`;
    main.local(this.relative(`./${path}`), variable);

    return variable;
  }

  /** The folder the parts of the page being written go in: `pages/monitor` beside `pages/monitor.ts`. */
  private partsFolder = '';

  /** An element where it is placed: written inline, or — one split off its file (`partsOf`) — the part it is now. */
  private child(spec: ElementSpec, imports: FileImports): string {
    return this.parts.has(spec) ? this.part(spec, imports) : this.element(spec, imports);
  }

  /**
   * An element of a large page written as a file of its own — `pages/monitor/left-column.ts`, an `ElementSpec` the page
   * or the part around it imports — each file holding few enough elements to read whole, as a project keeps its files.
   */
  private part(spec: ElementSpec, imports: FileImports): string {
    const folder = this.partsFolder;
    const path = this.freePath(`${folder}/${slugify(spec.id ?? spec.type, 'part')}`);
    const own = new FileImports();
    const at = this.at;
    this.at = folder;
    partsOf(spec.children ?? []).forEach(part => this.parts.add(part));
    const object = this.element(spec, own);
    this.at = at;

    const variable = this.names.claim(withSuffix(camel(spec.id ?? path.slice(path.lastIndexOf('/') + 1)), 'Part'));
    own.types.add('ElementSpec');
    this.files[`${path}.ts`] =
      `${own.render(this.packageName)}\n\nexport const ${variable}: ElementSpec = ${object};\n`;
    imports.local(this.importOf(path), variable);

    return variable;
  }

  /** A component, written beside the pages: its own file when split, inline otherwise. */
  private component(spec: ComponentSpec, main: FileImports): string {
    const imports = this.options.split ? new FileImports() : main;
    const { root, ...fields } = spec;
    const parts = Object.entries(fields).map(([key, value]) => `${keyLiteral(key)}: ${literal(value)}`);
    parts.push(`root: ${this.element(root, imports)}`);
    const object = `{ ${parts.join(', ')} }`;

    if (!this.options.split) {
      return object;
    }

    const variable = this.names.claim(withSuffix(camel(spec.id), 'Component'));
    imports.types.add('ComponentSpec');
    this.files[`components/${spec.id}.ts`] =
      `${imports.render(this.packageName)}\n\nexport const ${variable}: ComponentSpec = ${object};\n`;
    main.local(this.relative(`./components/${spec.id}`), variable);

    return variable;
  }

  /**
   * An instance, as the call that places it: `component('card', { props, children })`. What fills its slots is
   * written by slot whenever a child names one, each child without the attribute that said so.
   */
  private instance(spec: ElementSpec, meta: { label: string } | undefined, imports: FileImports): string {
    const { referenceType: _referenceType, referenceId, ...props } = spec.attributes ?? {};
    const declared = (this.spec.components ?? []).find(component => component.id === referenceId);
    const fallback = declared?.slots?.[0];
    const children = spec.children ?? [];
    const slotted = children.some(child => typeof child.attributes?.slot === 'string');
    const unslot = (child: ElementSpec): ElementSpec => {
      const { slot: _slot, ...attributes } = child.attributes ?? {};

      return { ...child, attributes };
    };

    let filled: string | undefined;
    if (slotted) {
      const bySlot = new Map<string, string[]>();
      for (const child of children) {
        const named = child.attributes?.slot;
        const slot = typeof named === 'string' ? named : (fallback ?? '');
        bySlot.set(slot, [...(bySlot.get(slot) ?? []), this.element(unslot(child), imports)]);
      }

      filled = `{ ${[...bySlot].map(([slot, specs]) => `${keyLiteral(slot)}: [${specs.join(', ')}]`).join(', ')} }`;
    } else if (children.length > 0) {
      filled = `[${children.map(child => this.element(child, imports)).join(', ')}]`;
    }

    const fields = [
      ...(spec.id === undefined ? [] : [`id: ${literal(spec.id)}`]),
      ...(Object.keys(props).length > 0 ? [`props: ${literal(props)}`] : []),
      ...this.authoringFields(spec, meta, imports),
      ...(filled ? [`children: ${filled}`] : [])
    ];
    imports.values.add('component');

    return `component(${literal(referenceId)}${fields.length > 0 ? `, { ${fields.join(', ')} }` : ''})`;
  }

  private element(spec: ElementSpec, imports: FileImports): string {
    if (spec.type === 'reference' && spec.attributes?.referenceType === 'component') {
      const label = spec.meta?.label;

      return this.instance(
        spec,
        label !== undefined && label !== defaultLabel(spec.type) ? { label } : undefined,
        imports
      );
    }

    const isFactory = FACTORY_NAMES.has(spec.type);
    const defaults = defaultAttributes(spec.type);
    const attributes = Object.fromEntries(
      Object.entries(spec.attributes ?? {}).filter(
        ([key, value]) => !(key in defaults && deepEqual(defaults[key], value))
      )
    );
    const label = spec.meta?.label;
    const meta = label !== undefined && label !== defaultLabel(spec.type) ? { label } : undefined;

    // An attribute named like an authoring field cannot be written flat; the spec's own shape says it plainly.
    if (Object.keys(attributes).some(key => AUTHORING_FIELDS.has(key))) {
      return this.literalElement(spec, attributes, meta, imports);
    }

    const content =
      isFactory && typeof attributes.content === 'string' && declaresAttribute(spec.type, 'content')
        ? attributes.content
        : undefined;
    const props: string[] = [];
    if (spec.id !== undefined) {
      props.push(`id: ${literal(spec.id)}`);
    }

    for (const [key, value] of Object.entries(attributes)) {
      if (!(content !== undefined && key === 'content')) {
        props.push(`${keyLiteral(key)}: ${literal(value)}`);
      }
    }

    props.push(...this.authoringFields(spec, meta, imports));
    const children =
      spec.children && spec.children.length > 0 ? spec.children.map(child => this.child(child, imports)) : undefined;
    // `factory(children)` and `factory(content)` are two signatures, never one: content with children takes props.
    const onlyChildren = props.length === 0 && children !== undefined && content === undefined;
    if (children && !onlyChildren) {
      props.push(`children: [${children.join(', ')}]`);
    } else if (spec.children && spec.children.length === 0) {
      props.push('children: []');
    }

    const propsLiteral = props.length > 0 ? `{ ${props.join(', ')} }` : '';
    const args = [
      ...(content !== undefined ? [literal(content)] : []),
      ...(onlyChildren ? [`[${children.join(', ')}]`] : []),
      ...(propsLiteral ? [propsLiteral] : [])
    ];

    if (isFactory) {
      imports.values.add(spec.type);

      return `${spec.type}(${args.join(', ')})`;
    }

    imports.values.add('element');
    const elementProps = [...props, ...(onlyChildren ? [`children: [${children.join(', ')}]`] : [])];

    return `element(${literal(spec.type)}${elementProps.length > 0 ? `, { ${elementProps.join(', ')} }` : ''})`;
  }

  private authoringFields(spec: ElementSpec, meta: { label: string } | undefined, imports: FileImports): string[] {
    const fields = ELEMENT_FIELDS.flatMap(key => {
      if (STRUCTURAL_FIELDS.has(key) || spec[key] === undefined) {
        return [];
      }

      if (key === 'class') {
        return [`class: ${this.classReference(spec.class, imports)}`];
      }

      if (key === 'slots') {
        const slots = Object.entries(spec.slots ?? {}).map(
          ([slot, value]) => `${keyLiteral(slot)}: ${this.classReference(value, imports)}`
        );

        return [`slots: { ${slots.join(', ')} }`];
      }

      return [`${key}: ${literal(spec[key])}`];
    });

    return meta ? [...fields, `meta: ${literal(meta)}`] : fields;
  }

  private literalElement(
    spec: ElementSpec,
    attributes: Record<string, unknown>,
    meta: { label: string } | undefined,
    imports: FileImports
  ): string {
    const fields = [
      `type: ${literal(spec.type)}`,
      ...(spec.id === undefined ? [] : [`id: ${literal(spec.id)}`]),
      `attributes: ${literal({ ...defaultAttributes(spec.type), ...attributes })}`,
      ...this.authoringFields(spec, meta ?? { label: defaultLabel(spec.type) }, imports),
      ...(spec.children ? [`children: [${spec.children.map(child => this.element(child, imports)).join(', ')}]`] : [])
    ];

    return `{ ${fields.join(', ')} }`;
  }
}

/** Writes a spec out as source files. See {@link SpecSourceOptions}. */
export const specToSource = (spec: SpaceSpec, options: SpecSourceOptions): SpecSourceFiles =>
  new SourceWriter(spec, options).write();
