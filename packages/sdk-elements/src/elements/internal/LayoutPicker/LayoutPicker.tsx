import { get } from '@plitzi/plitzi-ui/helpers';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo } from 'react';

import { resolveLayoutChain } from '@plitzi/sdk-shared/schema';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import type { PageTenant } from '@plitzi/sdk-shared/tenants';

export type LayoutPickerProps = {
  layout?: string;
  layoutContainer?: string;
  /** The layout being edited, when it is one: it cannot sit in itself, nor in a shell that already sits in it. */
  ownLayoutId?: string;
  /**
   * The site of what picks — a page, or a layout — in a space that serves businesses: only a layout of that site, or of
   * both, is offered (`page-layout-other-site`). Left out, every layout.
   */
  site?: { tenant: PageTenant | undefined };
  onUpdate?: (key: string, value: string) => void;
};

/** Which shell something is rendered inside, and the container in that shell its content goes into. */
const LayoutPicker = ({ layout = '', layoutContainer = '', ownLayoutId, site, onUpdate }: LayoutPickerProps) => {
  const [[flat, pageFolders]] = useCommonStore(['schema.flat', 'schema.pageFolders']);
  // Read apart, so a site handed in again each render does not list the layouts again.
  const bySite = site !== undefined;
  const siteTenant = site?.tenant;

  const layouts = useMemo(
    () =>
      Object.values(flat).filter(element => {
        if (get(element, 'definition.type', '') !== 'layoutContainer') {
          return false;
        }

        if (
          ownLayoutId &&
          resolveLayoutChain(id => flat[id], element.id, '').some(link => link.layout === ownLayoutId)
        ) {
          return false;
        }

        const shell = bySite ? pageAudienceOf(element.attributes, pageFolders) : undefined;

        // The one picked stays listed, so a page already in another site's layout says which it is.
        return element.id === layout || shell === undefined || shell === siteTenant;
      }),
    [flat, pageFolders, ownLayoutId, bySite, siteTenant, layout]
  );

  const layoutContainers = useMemo(() => {
    if (!layout) {
      return [];
    }

    return Object.values(flat).filter(
      element => get(element, 'definition.type', '') === 'container' && get(element, 'definition.rootId', '') === layout
    );
  }, [flat, layout]);

  const handleChangeLayout = useCallback(
    (value: string) => {
      onUpdate?.('layout', value);
      onUpdate?.('layoutContainer', '');
    },
    [onUpdate]
  );

  const handleChangeLayoutContainer = useCallback((value: string) => onUpdate?.('layoutContainer', value), [onUpdate]);

  return (
    <>
      <Select value={layout} placeholder="None" label="Layout" onChange={handleChangeLayout} size="xs">
        {layouts.map(({ id, definition: { label } }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </Select>
      {layout && (
        <Select
          value={layoutContainer}
          placeholder="None"
          label="Layout Container Body"
          onChange={handleChangeLayoutContainer}
          size="xs"
        >
          {layoutContainers.map(({ id, definition: { label } }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      )}
    </>
  );
};

export default LayoutPicker;
