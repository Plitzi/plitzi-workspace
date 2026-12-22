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
      If you leave it empty, links show a picture of your home page made by Plitzi
      {made.madeAt !== undefined ? `, last updated ${ageAgo(made.madeAt * 1000)}.` : '. There is none yet.'} Each
      published version gets its own picture the first time a link to it is shared.
    </span>
    <div className="flex">
      <Button size="xs" intent="secondary" iconPlacement="before" disabled={made.making} onClick={onMake}>
        <Button.Icon icon="fa-solid fa-camera" />
        {made.making ? 'Making the picture…' : made.image ? 'Update picture' : 'Make picture'}
      </Button>
    </div>
    {made.said && <Notice tone={made.said.tone}>{made.said.text}</Notice>}
  </div>
);

export default MadeSharePicture;
