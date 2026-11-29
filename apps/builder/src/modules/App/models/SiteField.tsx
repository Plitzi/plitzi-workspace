import Form from '@plitzi/plitzi-ui/Form';
import { z } from 'zod';

import { isPageTenant } from '@plitzi/sdk-shared/tenants';

import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/** A form's site, in a space that serves businesses: one of the two, or `''` — both share it. */
export const siteFieldSchema = z.union([z.custom<PageTenant>(isPageTenant), z.literal('')]).optional();

/** The site a page, a layout or a folder is made for: written only when it is one, never as `''`. */
export const siteOf = (tenant: PageTenant | '' | undefined): { tenant?: PageTenant } => (tenant ? { tenant } : {});

/**
 * Which site of a space that serves businesses it is of — the same words the Pages panel lists them under. A folder that
 * says one says it for everything in it.
 */
const SiteField = () => (
  <Form.Select name="tenant" label="Site" placeholder="Shared by both" size="sm">
    <option value="none">Your space</option>
    <option value="required">Businesses</option>
  </Form.Select>
);

export default SiteField;
