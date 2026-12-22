import Button from '@plitzi/plitzi-ui/Button';

import EmptyState from '@pmodules/App/components/EmptyState';

export type FunctionsOfferProps = {
  /** The template's name. */
  template: string;
  isInstalling?: boolean;
  onInstall?: () => void;
};

/**
 * The functions the space's template brought, offered to install: a space made from a template may be on a plan
 * that keeps no server code, so they wait here until it can. Installing saves them as the space's own.
 */
const FunctionsOffer = ({ template, isInstalling = false, onInstall }: FunctionsOfferProps) => (
  <div className="mx-auto w-full max-w-5xl px-6 py-6 2xl:max-w-7xl">
    <EmptyState
      icon="fa-solid fa-code"
      title="This template has functions to install"
      description={
        <>
          <b>{template}</b>, the template of this space, comes with its own functions. Install them to run them here.
          Plitzi keeps them with your space, which needs a paid plan.
        </>
      }
      action={
        <Button size="sm" disabled={isInstalling} onClick={onInstall}>
          {isInstalling ? 'Installing…' : 'Install the template’s functions'}
        </Button>
      }
    />
  </div>
);

export default FunctionsOffer;
