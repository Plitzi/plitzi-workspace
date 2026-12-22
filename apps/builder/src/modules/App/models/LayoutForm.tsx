import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import SiteField, { siteFieldSchema } from './SiteField';

import type { PageFolder } from '@plitzi/sdk-shared';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';
import type { MouseEvent } from 'react';

const layoutFormSchema = z.object({
  name: z.string().min(3, { message: 'Too short' }).max(20, { message: 'Too long' }),
  pageFolder: z.string().optional(),
  tenant: siteFieldSchema
});

export type LayoutFormValues = z.infer<typeof layoutFormSchema>;

export type LayoutFormProps = {
  name?: string;
  pageFolder?: string;
  pageFolders?: PageFolder[];
  /** The site it is the shell of, in a space that serves tenants: the section it is made from. */
  tenant?: PageTenant;
  servesBusinesses?: boolean;
  onClose?: (e?: MouseEvent) => void;
  onSubmit?: (e: MouseEvent | undefined, values: LayoutFormValues) => void;
};

const LayoutForm = ({
  name = 'New layout',
  pageFolder = '',
  pageFolders,
  tenant,
  servesBusinesses = false,
  onClose,
  onSubmit
}: LayoutFormProps) => {
  const form = useForm({
    defaultValues: { name, pageFolder, tenant: tenant ?? '' },
    config: { schema: layoutFormSchema }
  });

  const handleSubmitInternal = useCallback((values: LayoutFormValues) => onSubmit?.(undefined, values), [onSubmit]);

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      <Form.Body>
        <Form.Input name="name" label="Layout name" size="sm" />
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
          Create layout
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default LayoutForm;
