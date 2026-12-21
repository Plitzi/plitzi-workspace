import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { isValidElementId } from '@plitzi/sdk-schema';

import SiteField, { siteFieldSchema } from './SiteField';

import type { PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { MouseEvent } from 'react';

export const pageFormSchema = z.object({
  name: z.string().min(3, { message: 'Too Short' }).max(20, { message: 'Too Long' }),
  slug: z.string().regex(/^[a-z0-9-]+$/i),
  id: z.string().refine(isValidElementId, { message: 'Start with a letter, then letters, numbers and hyphens' }),
  pageFolder: z.string().optional(),
  tenant: siteFieldSchema
});

export type PageFormValues = z.infer<typeof pageFormSchema>;

export type PageFormProps = {
  name?: string;
  slug?: string;
  id?: string;
  pageFolder?: string;
  pageFolders?: PageFolder[];
  /** The site it is made for, in a space that serves tenants: the section it is made from. */
  tenant?: PageTenant;
  servesBusinesses?: boolean;
  onClose?: (e: MouseEvent) => void;
  onSubmit?: (e: MouseEvent | undefined, values: PageFormValues) => void;
};

const PageForm = ({
  name = 'New Page',
  slug = 'new-page',
  id = 'new-page',
  pageFolder = '',
  pageFolders,
  tenant,
  servesBusinesses = false,
  onClose,
  onSubmit
}: PageFormProps) => {
  const form = useForm({
    defaultValues: { name, slug, id, pageFolder, tenant: tenant ?? '' },
    config: { schema: pageFormSchema }
  });

  const handleChangeName = useCallback(
    (value: string) => {
      const derived = value
        .replaceAll(' ', '-')
        .toLowerCase()
        .replaceAll(/([^a-z0-9-]+)/gi, '');
      form.formMethods.setValue('slug', derived);
      form.formMethods.setValue('id', derived);
    },
    [form.formMethods]
  );

  const handleSubmitInternal = useCallback((values: PageFormValues) => onSubmit?.(undefined, values), [onSubmit]);

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      <Form.Body>
        <Form.Input name="name" onChange={handleChangeName} label="Page name" size="sm" />
        <Form.Input name="slug" label="Slug / Path" size="sm" />
        <Form.Input name="id" label="Name" size="sm" />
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
        <Button onClick={onClose} size="sm">
          Cancel
        </Button>
        <Button type="submit" size="sm">
          Submit
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default PageForm;
