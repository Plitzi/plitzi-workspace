import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { ENVIRONMENT_META, PUBLISHED_ENVIRONMENTS } from '@pmodules/App/helpers/environments';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { PublishedEnvironment } from '@pmodules/App/helpers/environments';
import type { FormEvent } from 'react';

export type AddDomainProps = {
  /** Called with the domain as the server kept it, which then opens: its DNS records are the next step. */
  onAdded: (domain: string) => void;
};

const isPublished = (value: string): value is PublishedEnvironment =>
  PUBLISHED_ENVIRONMENTS.some(environment => environment === value);

/**
 * A domain of the owner's own added to the space, serving one environment. It is served once its DNS records are
 * there: the domain opens on them as it is added.
 */
const AddDomain = ({ onAdded }: AddDomainProps) => {
  const { mutate } = useBuilderNetwork();
  const [domain, setDomain] = useState('');
  const [environment, setEnvironment] = useState<PublishedEnvironment>('production');
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string>();

  const handleDomain = useCallback((value: string) => {
    setDomain(value);
    setProblem(undefined);
  }, []);

  const handleEnvironment = useCallback((value: string) => {
    if (isPublished(value)) {
      setEnvironment(value);
    }
  }, []);

  const handleAdd = useCallback(async () => {
    setAdding(true);
    setProblem(undefined);
    const response = await mutate('SpaceAddDomain', { domain: domain.trim(), environment }, true, false);
    setAdding(false);
    if (response.result) {
      setDomain('');
      onAdded(response.result.domain.domain);
    } else {
      setProblem(messageOf(response.error, 'The domain could not be added.'));
    }
  }, [domain, environment, mutate, onAdded]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void handleAdd();
    },
    [handleAdd]
  );

  return (
    <ViewSection
      id="add-domain"
      title="Add a domain"
      description="A domain you own, such as shop.example.com. It shows the environment you choose once its DNS records are in place."
    >
      <form className="flex flex-wrap items-end gap-3" aria-label="Add a domain" onSubmit={handleSubmit}>
        <Input
          size="sm"
          className="min-w-0 grow basis-56"
          name="domain"
          label="Domain"
          placeholder="shop.example.com"
          value={domain}
          onChange={handleDomain}
        />
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-ui-fg-subtle">Serves</span>
          <Select size="sm" name="environment" value={environment} onChange={handleEnvironment}>
            {PUBLISHED_ENVIRONMENTS.map(each => (
              <option key={each} value={each}>
                {ENVIRONMENT_META[each].label}
              </option>
            ))}
          </Select>
        </label>
        <Button size="sm" type="submit" disabled={adding || domain.trim() === ''}>
          {adding ? 'Adding…' : 'Add domain'}
        </Button>
      </form>
      {problem && <Notice tone="danger">{problem}</Notice>}
    </ViewSection>
  );
};

export default AddDomain;
