import Button from '@plitzi/plitzi-ui/Button';

import EmptyState from '@pmodules/App/components/EmptyState';

export type FunctionsOfferProps = {
  /** The template's name. */
  template: string;
  isInstalling?: boolean;
  onInstall?: () => void;
};

/**
 * The functions the space's template brought, offered to install: a space made from a template has no private bucket to
 * keep server code on at first, so they wait here until it has one. Installing saves them as the space's own.
 */
const FunctionsOffer = ({ template, isInstalling = false, onInstall }: FunctionsOfferProps) => (
  <div className="mx-auto w-full max-w-5xl px-6 py-6 2xl:max-w-7xl">
    <EmptyState
      icon="fa-solid fa-code"
      title="This template has functions to install"
      description={
        <>
          <b>{template}</b>, the template of this space, comes with its own functions. Install them to run them here.
          They are stored in the space’s private bucket: if there is none, add one first in Assets → Files.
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
