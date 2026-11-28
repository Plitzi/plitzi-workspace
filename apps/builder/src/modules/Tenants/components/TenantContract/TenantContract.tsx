import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import RolesEditor from '@pmodules/Visitors/components/RolesEditor';

import type { VisitorRoles } from '@plitzi/sdk-shared/auth';
import type { TenantBrandField, TenantsContract } from '@plitzi/sdk-shared/tenants';
import type { ChangeEvent } from 'react';

export type TenantContractProps = {
  /** `settings.tenants` as the builder's document holds it — none, and the space serves no businesses yet. */
  contract: TenantsContract | undefined;
};

type FieldType = TenantBrandField['type'];

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'color', label: 'Colour' },
  { value: 'image', label: 'Image' },
  { value: 'text', label: 'Text' },
  { value: 'font', label: 'Typeface' },
  { value: 'phone', label: 'Phone' },
  { value: 'email', label: 'Email' },
  { value: 'url', label: 'Address (https)' }
];

/** What a space that starts serving businesses declares first: a name, a logo, a colour — and who owns each. */
const STARTER: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Business name', default: 'Your business', head: 'title' },
    logo: { type: 'image', label: 'Logo', head: 'icon' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'] },
  signup: false
};

/** A new field of a type, with what that type needs to be valid. */
const fieldOf = (type: FieldType, label: string): TenantBrandField => {
  switch (type) {
    case 'color':
      return { type, label, default: '#1d4ed8' };
    case 'font':
      return { type, label, options: ['Inter'], default: 'Inter' };
    case 'image':
    case 'text':
    case 'phone':
    case 'email':
    case 'url':
      return { type, label };
  }
};

const defaultOf = (field: TenantBrandField): string => field.default ?? '';

/**
 * What the space lets each business it serves brand, and the roles their people hold in it (`settings.tenants`):
 * published and exported with the space like its visitor roles. Saved as it is edited, and only when the platform would
 * take it — what is wrong is said instead.
 */
const TenantContract = ({ contract }: TenantContractProps) => {
  const { eventBridge } = use(EventBridgeContext);
  const [problem, setProblem] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<FieldType>('color');

  const save = useCallback(
    (next: TenantsContract | undefined) => {
      if (next === undefined) {
        setProblem('');
        void eventBridge.emit('main', 'schemaUpdateSettings', undefined, 'tenants');

        return true;
      }

      const checked = checkTenantsContract(next);
      if (!checked.ok) {
        setProblem(checked.problem);

        return false;
      }

      setProblem('');
      void eventBridge.emit('main', 'schemaUpdateSettings', checked.contract, 'tenants');

      return true;
    },
    [eventBridge]
  );

  const handleStart = useCallback(() => save(STARTER), [save]);

  const changeField = useCallback(
    (key: string, change: Readonly<Record<string, unknown>>) => {
      if (!contract) {
        return;
      }

      const field = contract.brand[key];
      // A change of one property, of the field's own type: `save` checks the field as a whole before anything is kept.
      save({ ...contract, brand: { ...contract.brand, [key]: { ...field, ...change } } });
    },
    [contract, save]
  );

  const handleText = useCallback(
    (key: string, prop: 'label' | 'default' | 'token') => (value: string) =>
      changeField(key, { [prop]: value === '' && prop !== 'label' ? undefined : value }),
    [changeField]
  );

  const handleOptions = useCallback(
    (key: string) => (value: string) =>
      changeField(key, {
        options: value
          .split(',')
          .map(option => option.trim())
          .filter(Boolean)
      }),
    [changeField]
  );

  const handleFlag = useCallback(
    (key: string, prop: 'scale' | 'pii') => (event: ChangeEvent<HTMLInputElement>) =>
      changeField(key, { [prop]: event.target.checked || undefined }),
    [changeField]
  );

  const handleHead = useCallback(
    (key: string) => (value: string) => changeField(key, { head: value === '' ? undefined : value }),
    [changeField]
  );

  const handleRemove = useCallback(
    (key: string) => () => {
      if (!contract) {
        return;
      }

      const { [key]: _removed, ...brand } = contract.brand;
      save({ ...contract, brand });
    },
    [contract, save]
  );

  const handleAdd = useCallback(() => {
    if (!contract) {
      return;
    }

    const key = newKey.trim();
    if (!key) {
      setProblem('Name the field first, like "accent": it is what a page reads, {{ tenant.brand.accent }}.');

      return;
    }

    if (Object.hasOwn(contract.brand, key)) {
      setProblem(`There is a field "${key}" already.`);

      return;
    }

    if (save({ ...contract, brand: { ...contract.brand, [key]: fieldOf(newType, key) } })) {
      setNewKey('');
    }
  }, [contract, newKey, newType, save]);

  const handleNewType = useCallback((value: string) => {
    const type = FIELD_TYPES.find(entry => entry.value === value);
    if (type) {
      setNewType(type.value);
    }
  }, []);

  const handleSignup = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => contract && save({ ...contract, signup: event.target.checked }),
    [contract, save]
  );

  const handleRoles = useCallback((roles: VisitorRoles) => contract && save({ ...contract, roles }), [contract, save]);

  if (!contract) {
    return (
      <EmptyState
        icon="fa-solid fa-store"
        title="One app, many businesses"
        description="Serve many businesses from this space — each with its name, logo and colours, its own people and its own address — while every one runs the same pages you build here."
        action={
          <Button size="sm" onClick={handleStart}>
            Serve businesses from this space
          </Button>
        }
      />
    );
  }

  return (
    <>
      <ViewSection title="What a business brands">
        <span className="text-ui-fg-subtle text-xs">
          Each business sets these; a page reads them as <code>{'{{ tenant.brand.<field> }}'}</code>. A colour with a
          token becomes the CSS variable <code>--token</code> on its pages — with a scale, its shades too. A field
          marked personal is sealed where it is kept and never shown to a visitor.
        </span>
        {Object.entries(contract.brand).map(([key, field]) => (
          <div key={key} className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {key} <span className="text-ui-fg-subtle text-xs">· {field.type}</span>
              </span>
              <Button size="xs" intent="secondary" onClick={handleRemove(key)}>
                Remove
              </Button>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Input
                size="sm"
                name={`${key}-label`}
                value={field.label}
                onChange={handleText(key, 'label')}
                label="Label"
              />
              <Input
                size="sm"
                name={`${key}-default`}
                value={defaultOf(field)}
                onChange={handleText(key, 'default')}
                label="Default"
              />
              {field.type === 'color' && (
                <Input
                  size="sm"
                  name={`${key}-token`}
                  value={field.token ?? ''}
                  onChange={handleText(key, 'token')}
                  label="Token (CSS variable)"
                  placeholder="primary"
                />
              )}
              {field.type === 'font' && (
                <Input
                  size="sm"
                  className="grow"
                  name={`${key}-options`}
                  value={field.options.join(', ')}
                  onChange={handleOptions(key)}
                  label="Typefaces offered, separated by commas"
                />
              )}
              {(field.type === 'text' || field.type === 'image') && (
                <Select
                  size="sm"
                  name={`${key}-head`}
                  value={field.head ?? ''}
                  onChange={handleHead(key)}
                  label="In the page's head"
                >
                  <option value="">Nowhere</option>
                  {field.type === 'text' && <option value="title">The title</option>}
                  {field.type === 'image' && <option value="icon">The icon</option>}
                  {field.type === 'image' && <option value="image">The share image</option>}
                </Select>
              )}
            </div>
            <div className="flex flex-wrap gap-4">
              {field.type === 'color' && (
                <Checkbox
                  size="xs"
                  name={`${key}-scale`}
                  type="checkbox"
                  checked={field.scale === true}
                  onChange={handleFlag(key, 'scale')}
                  label=" Its shades too (50–950)"
                />
              )}
              <Checkbox
                size="xs"
                name={`${key}-pii`}
                type="checkbox"
                checked={field.pii === true}
                onChange={handleFlag(key, 'pii')}
                label=" Personal data: sealed, never shown to a visitor"
              />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-end gap-2">
          <Input size="sm" name="newField" value={newKey} onChange={setNewKey} label="New field" placeholder="accent" />
          <Select size="sm" name="newFieldType" value={newType} onChange={handleNewType} label="Type">
            {FIELD_TYPES.map(type => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
          <Button size="sm" onClick={handleAdd}>
            Add field
          </Button>
        </div>
      </ViewSection>
      <ViewSection title="Their people's roles">
        <span className="text-ui-fg-subtle text-xs">
          What someone may do in the business they belong to — never in another. <code>tenantManage</code> brings people
          and domains in, <code>tenantBrand</code> changes the brand; the rest are your actions' own.
        </span>
        <RolesEditor roles={contract.roles ?? {}} onSave={handleRoles} path="settings.tenants.roles" />
        <Checkbox
          size="sm"
          name="tenantSignup"
          type="checkbox"
          checked={contract.signup === true}
          onChange={handleSignup}
          label=" A business may sign itself up (tenant.create), and owns what it creates"
        />
      </ViewSection>
      {problem && <Notice tone="danger">{problem}</Notice>}
    </>
  );
};

export default TenantContract;
