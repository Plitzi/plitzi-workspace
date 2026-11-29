import Button from '@plitzi/plitzi-ui/Button';

import Notice from '@pmodules/App/components/Notice';
import { ageAgo } from '@pmodules/App/helpers/age';

import type { MadeSharePicture as Made } from '../../useMadeSharePicture';

export type MadeSharePictureProps = {
  made: Made;
  onMake: () => void;
};

/**
 * Where the site names no share picture: the one the deployment made of its home page, how old it is, and the way to
 * make it again once the page changed.
 */
const MadeSharePicture = ({ made, onMake }: MadeSharePictureProps) => (
  <div className="border-ui-line bg-ui-raised flex flex-col gap-2 rounded-lg border px-3 py-2.5">
    <span className="text-ui-fg-muted text-xs leading-relaxed">
      Left empty, links show a picture Plitzi makes of your home page
      {made.madeAt !== undefined ? ` — this one ${ageAgo(made.madeAt * 1000)}.` : '. None is made yet.'} A published
      version gets its own the first time a link to it is shared, and again after you make this one again.
    </span>
    <div className="flex">
      <Button size="xs" intent="secondary" iconPlacement="before" disabled={made.making} onClick={onMake}>
        <Button.Icon icon="fa-solid fa-camera" />
        {made.making ? 'Drawing your home page…' : made.image ? 'Make it again' : 'Make it now'}
      </Button>
    </div>
    {made.said && <Notice tone={made.said.tone}>{made.said.text}</Notice>}
  </div>
);

export default MadeSharePicture;
