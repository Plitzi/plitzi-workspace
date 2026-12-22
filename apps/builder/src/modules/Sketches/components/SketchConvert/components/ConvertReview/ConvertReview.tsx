import { nodeNameOf } from '../../../../helpers/convert';

import type { SketchConversion } from '@plitzi/sdk-authoring';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ConvertReviewProps = {
  page: SketchPage;
  conversion: SketchConversion;
  /** Problems found of the page as it will be written. */
  warnings: readonly { code: string; message: string }[];
};

/** What the person should know before it is written: the classes, the images to set, what will not adapt or link. */
const ConvertReview = ({ page, conversion, warnings }: ConvertReviewProps) => (
  <div className="flex flex-col gap-2 text-xs">
    {conversion.asStructure && (
      <p className="text-ui-fg-muted">
        This is a draft. Only its structure is added to the space, without its styles, so design it there afterwards.
      </p>
    )}
    {conversion.classes.length > 0 && (
      <div>
        <h4 className="text-ui-fg font-semibold">Classes</h4>
        <ul className="text-ui-fg-muted">
          {conversion.classes.map(entry => (
            <li key={entry.name}>
              <code>{entry.name}</code> — {entry.reused ? 'the space’s own' : 'new'}, used by {entry.nodeIds.length}
            </li>
          ))}
        </ul>
      </div>
    )}
    {conversion.imagesToSet.length > 0 && (
      <p className="text-ui-fg-muted">
        {conversion.imagesToSet.length === 1 ? 'One image' : `${String(conversion.imagesToSet.length)} images`} to
        choose from the space’s media. The page cannot be published until you do.
      </p>
    )}
    {conversion.droppedLinks.length > 0 && (
      <p className="text-ui-fg-muted">
        Not linked, because their page is not in the space yet:{' '}
        {conversion.droppedLinks.map(id => nodeNameOf(page, id)).join(', ')}.
      </p>
    )}
    {warnings.length > 0 && (
      <ul className="text-ui-fg-muted flex flex-col gap-1" aria-label="Problems found">
        {warnings.map(warning => (
          <li key={`${warning.code}:${warning.message}`}>
            <code>{warning.code}</code> {warning.message}
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default ConvertReview;
