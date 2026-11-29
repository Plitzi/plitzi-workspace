import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { isPageTenant } from '@plitzi/sdk-shared/tenants';

import type { PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { MouseEvent } from 'react';

const pageFolderFormSchema = z.object({
  name: z.string().min(3, { message: 'Too Short' }).max(20, { message: 'Too Long' }),
  // Empty, the folder only groups its pages: it adds nothing to their address.
  slug: z.string().regex(/^([a-z][a-z0-9_-]+)?$/i, {
    message: 'Letters, numbers, _ and -, starting with a letter — or leave it empty'
  }),
  parentId: z.string().optional(),
  tenant: z.union([z.custom<PageTenant>(isPageTenant), z.literal('')]).optional()
});

export type PageFolderFormValues = z.infer<typeof pageFolderFormSchema>;

/** The folder the form says, as it is kept: served at both is no `tenant` at all, and no parent no `parentId`. */
export const pageFolderOf = (id: string, { name, slug, parentId, tenant }: PageFolderFormValues): PageFolder => ({
  id,
  name,
  slug,
  ...(parentId ? { parentId } : {}),
  ...(tenant ? { tenant } : {})
});

export type PageFolderFormProps = {
  name?: string;
  slug?: string;
  parentId?: string;
  /** Whom its pages are served to, in a space that serves businesses: a new folder takes the site it is made in. */
  tenant?: PageTenant;
  servesBusinesses?: boolean;
  pageFolders?: PageFolder[];
  onClose?: (e?: MouseEvent) => void;
  onSubmit?: (e: MouseEvent | undefined, values: PageFolderFormValues) => void;
};

const PageFolderForm = ({
  name = 'New Folder',
  slug = 'new-folder',
  parentId = '',
  tenant,
  servesBusinesses = false,
  pageFolders,
  onClose,
  onSubmit
}: PageFolderFormProps) => {
  const form = useForm({
    defaultValues: { name, slug, parentId, tenant: tenant ?? '' },
    config: { schema: pageFolderFormSchema }
  });

  const handleChangeName = useCallback(
    (value: string) => {
      form.formMethods.setValue(
        'slug',
        value
          .replaceAll(' ', '-')
          .toLowerCase()
          .replaceAll(/([^a-z0-9-]+)/gi, '')
      );
    },
    [form.formMethods]
  );

  const handleSubmitInternal = useCallback((values: PageFolderFormValues) => onSubmit?.(undefined, values), [onSubmit]);

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      <Form.Body>
        <Form.Input name="name" label="Folder Name" onChange={handleChangeName} size="sm" />
        <Form.Input name="slug" label="Folder Slug / Path" placeholder="Empty: it only groups its pages" size="sm" />
        <Form.Select name="parentId" label="Parent Folder" placeholder="None" size="sm">
          {pageFolders &&
            Object.values(pageFolders).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </Form.Select>
        {servesBusinesses && (
          <Form.Select name="tenant" label="Its pages are served" placeholder="At both" size="sm">
            <option value="required">Under a business — a business&apos;s site</option>
            <option value="none">At the space&apos;s own address — your space&apos;s site</option>
          </Form.Select>
        )}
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

export default PageFolderForm;
