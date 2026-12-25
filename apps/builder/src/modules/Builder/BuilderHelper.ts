import { produce } from 'immer';

import { fitSnippet } from '@plitzi/sdk-schema';
import { get, set, pick } from '@plitzi/sdk-shared/helpers';
import { generateCache, makeSelector } from '@plitzi/sdk-style';
import { generateStyleSelector } from '@plitzi/sdk-style/helpers';
import { makeIdMinter } from '@pmodules/Elements/ElementHelper';

import { holdsChildren } from './helpers/holdsChildren';

import type { ComponentDefinition, DropPosition, Element, Schema, SchemaVariable, Style } from '@plitzi/sdk-shared';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder';
import type { BuilderMutationsMap, BuilderQueriesMap } from '@plitzi/sdk-shared/network';
import type { BuilderNetworkContextValue } from '@plitzi/sdk-shared/network/react';

const getImageSize = async (file: File): Promise<{ height: number; width: number }> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    // Read the contents of Image File.
    reader.readAsDataURL(file);
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const image = new Image();

      // Set the Base64 string return from FileReader as source.
      image.src = e.target?.result as string;

      image.onload = function () {
        const { height, width } = this as HTMLImageElement;
        resolve({ height, width });
      };

      image.onerror = function () {
        reject(new Error('Invalid image'));
      };
    };
  });

const processResource = async (clipboardData: DataTransfer) => {
  const file = get(clipboardData, 'files.0') as File | undefined;
  if (!file) {
    return undefined;
  }

  if (file.type.includes('image')) {
    const size = await getImageSize(file);

    if (!(size instanceof Error) && size.width && size.height && size.width <= 1000 && size.height <= 1000) {
      return { file: new File([file], file.name, { type: file.type }), metadata: { size } };
    }
  }

  return { file: new File([file], file.name, { type: file.type }), metadata: {} };
};

const processPlitziSnippet = (clipboardData: DataTransfer) => {
  const data = clipboardData.getData('application/json');
  if (!data) {
    return undefined;
  }

  let dataParsed:
    | {
        type: string;
        payload: {
          elements: { acum: Record<string, Element>; item: Element };
          style: Style;
          variables: Schema['variables'];
        };
      }
    | undefined;
  try {
    dataParsed = JSON.parse(data) as {
      type: string;
      payload: {
        elements: { acum: Record<string, Element>; item: Element };
        style: Style;
        variables: Schema['variables'];
      };
    };
  } catch {
    return undefined;
  }

  if (dataParsed.type !== 'add##plitzi-snippet') {
    return undefined;
  }

  return dataParsed;
};

const processText = (clipboardData: DataTransfer) => {
  const text = clipboardData.getData('text/plain');
  if (!text) {
    return undefined;
  }

  return text.split('\n').filter(p => p);
};

export const getClipboardDataProcessed = async (clipboardData?: DataTransfer) => {
  if (!clipboardData) {
    return undefined;
  }

  let data: unknown;
  let dataType: 'text' | 'resource' | 'snippet' = 'text';
  if (clipboardData.types.includes('Files')) {
    dataType = 'resource';
    data = await processResource(clipboardData);
  } else if (clipboardData.types.includes('application/json')) {
    dataType = 'snippet';
    data = processPlitziSnippet(clipboardData);
  } else {
    dataType = 'text';
    data = processText(clipboardData);
  }

  if (!data) {
    return undefined;
  }

  return { dataType, data } as
    | { dataType: 'text'; data: string[] }
    | { dataType: 'resource'; data: { file: File; metadata: { size?: { height: number; width: number } } } }
    | {
        dataType: 'snippet';
        data: {
          payload: {
            elements: { acum: Record<string, Element>; item: Element };
            style: Style;
            variables: Schema['variables'];
          };
        };
      };
};

/**
 * A pasted element, named on the spot.
 *
 * `mintId` names it free of the space and of the rest of the paste, so what is placed keeps the name it is given here:
 * it is selected by it, and an image is told by it where its file ended up.
 */
export const getElementDefinition = (
  componentDefinitions: Record<string, ComponentDefinition>,
  mintId: (type: string) => string,
  type: string,
  attributes?: Element['attributes'],
  styleSelectors?: Element['definition']['styleSelectors'],
  parentId: string = ''
) => {
  let elementDefinition = pick(componentDefinitions[type], ['definition', 'attributes']) as
    { definition: Element['definition']; attributes: Element['attributes'] } | undefined;
  if (!elementDefinition) {
    return undefined;
  }

  elementDefinition = produce(elementDefinition, draft => {
    if (attributes) {
      switch (type) {
        case 'image':
          if (attributes.src) {
            set(draft, 'attributes.src', attributes.src);
          }

          break;
        case 'video':
          if (attributes.src) {
            set(draft, 'attributes.src', attributes.src);
          }

          break;

        case 'paragraph': {
          if (attributes.content) {
            set(draft, 'attributes.content', attributes.content);
          }

          break;
        }

        case 'reference': {
          if (attributes.referenceType && attributes.referenceId) {
            set(draft, 'attributes.referenceType', attributes.referenceType);
            set(draft, 'attributes.referenceId', attributes.referenceId);
          }

          break;
        }

        default:
      }
    }

    if (styleSelectors && Object.keys(styleSelectors).length > 0) {
      Object.keys(styleSelectors).forEach(mode => {
        set(draft, `definition.styleSelectors.${mode}`, styleSelectors[mode]);
      });
    }

    if (parentId) {
      set(draft, 'definition.parentId', parentId);
    }
  });

  return {
    id: mintId(type),
    ...(JSON.parse(JSON.stringify(elementDefinition)) as {
      definition: Element['definition'];
      attributes: Element['attributes'];
    })
  };
};

type BuilderMetadata = {
  mutate: BuilderNetworkContextValue<BuilderQueriesMap, BuilderMutationsMap>['mutate'];
  builderDropElement: BuilderContextValue['builderDropElement'];
  elementSelected: string;
  setSelected: (id?: string, iframeDOM?: HTMLIFrameElement | null, force?: boolean) => void;
  getSchema: () => Schema;
  getStyle: () => Style;
  componentDefinitions: Record<string, ComponentDefinition>;
  baseElementId?: string;
  builderHandler: BuilderContextValue['builderHandler'];
};

/**
 * Where a paste goes for the element selected, the best first: inside one that holds others, else right after it — a
 * heading is copied beside itself. After is also where it goes when the element takes others but not this one; whether
 * each will have it is the drop's to say.
 */
export const pastePositions = (
  selected: Element | undefined,
  componentDefinitions: Record<string, ComponentDefinition>
): DropPosition[] => {
  if (!selected) {
    return [];
  }

  return [
    ...(holdsChildren(selected, componentDefinitions) ? (['inside'] as const) : []),
    ...(selected.definition.parentId ? (['bottom'] as const) : [])
  ];
};

export const processPaste = async (clipboardData: DataTransfer, builderMetadata: BuilderMetadata) => {
  const {
    mutate,
    builderDropElement,
    elementSelected,
    setSelected,
    getSchema,
    getStyle,
    componentDefinitions,
    baseElementId,
    builderHandler
  } = builderMetadata;
  const details = await getClipboardDataProcessed(clipboardData);
  if (!details) {
    return false;
  }

  const { dataType, data } = details;
  // One minter for the whole paste, so a container and its paragraphs cannot claim the same name.
  const mintId = makeIdMinter(getSchema());
  let snippetData: {
    elements: Record<string, Element>;
    baseElement?: Element;
    style: Style;
    variables: SchemaVariable[];
  } = {
    elements: {},
    baseElement: undefined,
    style: {
      platform: { desktop: {}, tablet: {}, mobile: {} },
      variables: {},
      theme: { default: 'system', schemes: ['light', 'dark'] },
      fonts: [],
      cache: ''
    },
    variables: []
  };
  if (dataType === 'resource') {
    const {
      file,
      metadata: { size }
    } = data;
    const type = file.type.split('/')[0];
    const selector = size ? makeSelector(type) : '';
    const elementDefinition = getElementDefinition(componentDefinitions, mintId, type, {}, { base: selector });
    if (!elementDefinition) {
      return false;
    }

    void mutate('SpaceAddResource', { resource: file, type }, false, false, { customFetch: true }).then(
      (result: unknown) => {
        if (result instanceof Error) {
          return;
        }

        // As it is by now — placed, and perhaps edited while its file went up. Gone, there is nothing to tell.
        const { flat } = getSchema();
        if (!Object.hasOwn(flat, elementDefinition.id)) {
          return;
        }

        const placed = flat[elementDefinition.id];
        const src = get(result, 'path', '');
        builderHandler('schemaUpdateElement', { ...placed, attributes: { ...placed.attributes, src } });
      }
    );

    if (size && selector) {
      set(
        snippetData,
        `style.platform.desktop.${selector}`,
        generateStyleSelector(
          selector,
          'class',
          { base: { default: { height: `${size.height}px`, width: `${size.width}px` } } },
          {}
        )
      );
      set(snippetData, 'style.cache', generateCache(snippetData.style));
    }

    set(snippetData, 'baseElement', elementDefinition);
  } else if (dataType === 'snippet') {
    const {
      payload: { elements, style, variables }
    } = data;
    Reflect.deleteProperty(elements.acum, elements.item.id);
    snippetData = { elements: elements.acum, baseElement: elements.item, style, variables };
  } else if (Array.isArray(data) && data.length > 1) {
    // dataType is Text
    const elementContainerDefinition = getElementDefinition(componentDefinitions, mintId, 'container');
    data.forEach(paragraph => {
      const elementDefinition = getElementDefinition(
        componentDefinitions,
        mintId,
        'paragraph',
        { content: paragraph },
        { base: '' },
        elementContainerDefinition?.id
      );
      if (elementDefinition && elementContainerDefinition) {
        snippetData.elements[elementDefinition.id] = elementDefinition;
        set(elementContainerDefinition, 'definition.items', [
          ...(get(elementContainerDefinition, 'definition.items', []) as string[]),
          elementDefinition.id
        ]);
      }
    });
    set(snippetData, 'baseElement', elementContainerDefinition);
  } else if (Array.isArray(data) && data.length === 1) {
    // dataType is Text
    const elementDefinition = getElementDefinition(componentDefinitions, mintId, 'paragraph', { content: data[0] });
    set(snippetData, 'baseElement', elementDefinition);
  }

  if (!snippetData.baseElement) {
    return false;
  }

  // Named for this space before it is placed: the copy is selected by the name it ends up with.
  const fitted = fitSnippet(
    { schema: getSchema(), style: getStyle() },
    { data: snippetData.baseElement, initialItems: snippetData.elements, style: snippetData.style }
  );
  const pasted = {
    elements: fitted.initialItems,
    baseElement: fitted.data,
    style: { ...snippetData.style, ...fitted.style },
    variables: snippetData.variables
  };
  const { flat } = getSchema();
  const selected = Object.hasOwn(flat, elementSelected) ? flat[elementSelected] : undefined;
  const placed = pastePositions(selected, componentDefinitions).some(position =>
    builderDropElement('add##plitzi-snippet', pasted, position, elementSelected, baseElementId)
  );
  if (placed) {
    setSelected(fitted.data.id, undefined, true);
  }

  return placed;
};
