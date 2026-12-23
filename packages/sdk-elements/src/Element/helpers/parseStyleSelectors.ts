import type { Element } from '@plitzi/sdk-shared';

const variantsOf = (value: string | string[]): string[] => (Array.isArray(value) ? value : [value]);

const parseStyleSelectors = (definition: Element['definition']) => {
  const styleVariant = definition.initialState?.styleVariant;
  // Without variants every selector stays as written, after the part's own class: nothing to look for in it, on every
  // selector of every element on each render.
  const hasVariants = styleVariant !== undefined && Object.keys(styleVariant).length > 0;

  return Object.fromEntries(
    Object.entries(definition.styleSelectors).map(([styleSelector, selectors]) => {
      const baseClass =
        styleSelector === 'base' ? `plitzi__${definition.type}` : `plitzi__${definition.type}-${styleSelector}`;

      if (typeof selectors !== 'string') {
        return [styleSelector, selectors];
      }

      if (!hasVariants) {
        return [styleSelector, selectors ? `${baseClass} ${selectors}` : baseClass];
      }

      // A variant of the element's type (its defaults, `plitzi__button`) needs no class written: it is the type's own.
      const { type } = definition;
      const ofType = styleVariant[type]?.[styleSelector];
      const part = styleSelector === 'base' ? type : `${type}-${styleSelector}`;
      const typeVariants = ofType ? variantsOf(ofType).map(variant => `${part}--${variant}`) : [];
      const classes = selectors.split(/\s+/).filter(Boolean);
      // A class keeps its name beside its variants, one called as the type (`button`) too: its rules are the class's.
      const named = classes.flatMap(name => {
        const variants = styleVariant[name]?.[styleSelector];

        return variants ? [name, ...variantsOf(variants).map(variant => `${name}--${variant}`)] : [name];
      });

      return [styleSelector, [...new Set([baseClass, ...typeVariants, ...named])].join(' ')];
    })
  ) as { base: string } & Omit<Record<string, string>, 'base'>;
};

export default parseStyleSelectors;
