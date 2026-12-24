import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { isValidElementId } from '@plitzi/sdk-schema';
import { slugOf } from '@plitzi/sdk-shared/helpers';

import SiteField, { siteFieldSchema } from './SiteField';

import type { PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { MouseEvent } from 'react';

export const pageFormSchema = z.object({
  name: z.string().trim().min(1, { message: 'Name the page' }).max(80, { message: 'At most 80 characters' }),
  slug: z.string().regex(/^[a-z0-9-]+$/i, { message: 'Letters, numbers and hyphens' }),
  id: z.string().refine(isValidElementId, { message: 'Start with a letter, then letters, numbers and hyphens' }),
  pageFolder: z.string().optional(),
  tenant: siteFieldSchema,
  from: z.string().optional()
});

/**
 * A page with no address of its own answers at its folder's (`/insights`), as its index; outside any folder that is the
 * home's, which is chosen on the page.
 */
const hasAddress = ({ slug, pageFolder }: { slug: string; pageFolder?: string }): boolean =>
  slug !== '' || !!pageFolder;

/** What a person is asked: the page's id is the space's own, made from its name as the page is. */
const pageAskedSchema = pageFormSchema
  .omit({ id: true })
  .extend({ slug: z.string().regex(/^[a-z0-9-]*$/i, { message: 'Letters, numbers and hyphens' }) })
  .refine(hasAddress, { path: ['slug'], message: 'Give it an address, or a folder to be the page of' });

export type PageFormValues = z.infer<typeof pageAskedSchema>;

export type PageFormProps = {
  name?: string;
  slug?: string;
  pageFolder?: string;
  pageFolders?: PageFolder[];
  /** The pages one can start as a copy of. */
  pages?: readonly { id: string; name: string }[];
  /** The site it is made for, in a space that serves tenants: the section it is made from. */
  tenant?: PageTenant;
  servesBusinesses?: boolean;
  onClose?: (e: MouseEvent) => void;
  onSubmit?: (e: MouseEvent | undefined, values: PageFormValues) => void;
};

const PageForm = ({
  name = 'New page',
  slug = 'new-page',
  pageFolder = '',
  pageFolders,
  pages = [],
  tenant,
  servesBusinesses = false,
  onClose,
  onSubmit
}: PageFormProps) => {
  const form = useForm({
    defaultValues: { name, slug, pageFolder, tenant: tenant ?? '', from: '' },
    config: { schema: pageAskedSchema }
  });

  const handleChangeName = useCallback(
    (value: string) => {
      form.formMethods.setValue('slug', slugOf(value));
    },
    [form.formMethods]
  );

  const handleSubmitInternal = useCallback((values: PageFormValues) => onSubmit?.(undefined, values), [onSubmit]);

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      <Form.Body>
        <Form.Input name="name" onChange={handleChangeName} label="Name" size="sm" />
        <Form.Input name="slug" label="Address" placeholder="Leave empty to use its folder’s own address" size="sm" />
        {pages.length > 0 && (
          <Form.Select name="from" label="Start from" placeholder="A blank page" size="sm">
            {pages.map(page => (
              <option key={page.id} value={page.id}>
                A copy of {page.name}
              </option>
            ))}
          </Form.Select>
        )}
        <Form.Select name="pageFolder" label="Page folder" placeholder="None" size="sm">
          {pageFolders &&
            Object.values(pageFolders).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </Form.Select>
        {servesBusinesses && <SiteField />}
      </Form.Body>
      <Form.Footer justify="end">
        <Button onClick={onClose} size="sm" intent="secondary">
          Cancel
        </Button>
        <Button type="submit" size="sm">
          Create page
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default PageForm;
