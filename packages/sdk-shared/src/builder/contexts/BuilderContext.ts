import { sharedContext } from '../../react/sharedContext';

import type {
  ComponentPluginWithHOC,
  DropPosition,
  Element,
  EventBridgeEvent,
  PluginBuilder,
  Schema,
  Style
} from '../../types';
import type { Dispatch, SetStateAction } from 'react';

export type BuilderContextValue = {
  mode: 'normal' | 'snippet';
  schemaName: string;
  setMultiPagesMode: Dispatch<SetStateAction<boolean>>;
  multiPagesMode: boolean;
  hasMultiPages: boolean;
  baseContext: { baseElementId: string };
  baseElementIdOriginal: string;
  builderSetBaseContext: (id?: string) => void;
  builderElementPermissions: {
    (element: Element, path: string, defaultValue?: boolean): boolean;
    (element: Element, path?: undefined, defaultValue?: boolean): PluginBuilder;
    (element: Element, path?: string, defaultValue?: boolean): boolean | PluginBuilder;
  };
  /** The person may write nothing here — their role, or a review holding the branch: words are drawn, never typed over. */
  readOnly: boolean;
  builderHandler: (event: EventBridgeEvent, ...data: unknown[]) => void;
  updateElement: (
    elementId: string,
    attributeKey: string,
    attributeValue: unknown,
    category?: 'attributes' | 'definition'
  ) => void;
  /**
   * Saves an element and what it holds as a snippet file in a public bucket of one of the space's CDNs, and says
   * whether it was saved — and why not, in words for whoever asked.
   */
  elementAsSnippet: (
    target: { cdnIdentifier: string; bucketIdentifier: string },
    details: { name: string; description: string },
    element: Element
  ) => Promise<{ saved: true } | { saved: false; reason: string }>;
  builderGetBaseElement: (
    otherBaseElementId?: string
  ) => undefined | { data: Element; Plugin: ComponentPluginWithHOC | Record<string, ComponentPluginWithHOC> };
  builderDropElement: {
    (
      type: 'add##plitzi-snippet',
      data: {
        elements: Record<string, Element>;
        baseElement?: Element;
        style: Style;
        variables: Schema['variables'];
      },
      dropPosition: DropPosition,
      toElementId: string,
      rootId?: string
    ): boolean;
    <T extends string>(
      type: `add##${Exclude<T, 'plitzi-snippet'>}`,
      data: {
        id?: string;
        element: Element;
      },
      dropPosition: DropPosition,
      toElementId: string,
      rootId?: string
    ): boolean;
    <T extends string>(
      type: `move##${Exclude<T, 'plitzi-snippet'>}`,
      data: {
        id: string;
        parentId: string;
        element: Element;
      },
      dropPosition: DropPosition,
      toElementId: string,
      rootId?: string
    ): boolean;
    (
      type: string,
      data:
        | {
            elements: Record<string, Element>;
            baseElement?: Element;
            style: Style;
            variables: Schema['variables'];
          }
        | {
            id: string;
            element: Element;
          }
        | {
            id: string;
            parentId: string;
            element: Element;
          },
      dropPosition: DropPosition,
      toElementId: string,
      rootId?: string
    ): boolean;
  };
  builderSetElementVisibility: (elementId: string, visibility: boolean) => void;
};

const builderContextDefaultValue: BuilderContextValue = {} as BuilderContextValue;

const BuilderContext = sharedContext<BuilderContextValue>('BuilderContext', builderContextDefaultValue);

export default BuilderContext;
