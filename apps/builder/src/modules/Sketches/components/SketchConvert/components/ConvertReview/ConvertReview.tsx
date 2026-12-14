import { nodeNameOf } from '../../../../helpers/convert';

import type { SketchConversion } from '@plitzi/sdk-authoring';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ConvertReviewProps = {
  page: SketchPage;
  conversion: SketchConversion;
  /** What authoring says of the page as it will be written. */
  warnings: readonly { code: string; message: string }[];
};

/** What the person should know before it is written: the classes, the images to set, what will not adapt or link. */
const ConvertReview = ({ page, conversion, warnings }: ConvertReviewProps) => (
  <div className="flex flex-col gap-2 text-xs">
    {conversion.asStructure && (
      <p className="text-ui-fg-muted">
        A wireframe: its structure becomes the space’s, its looks and tries do not — design it in the space after.
      </p>
    )}
    {conversion.classes.length > 0 && (
      <div>
        <h4 className="text-ui-fg font-semibold">Classes</h4>
        <ul className="text-ui-fg-muted">
          {conversion.classes.map(entry => (
            <li key={entry.name}>
              <code>{entry.name}</code> — {entry.reused ? 'the space’s own' : 'new'}, worn by {entry.nodeIds.length}
            </li>
          ))}
        </ul>
      </div>
    )}
    {conversion.imagesToSet.length > 0 && (
      <p className="text-ui-fg-muted">
        {conversion.imagesToSet.length === 1 ? 'One image' : `${String(conversion.imagesToSet.length)} images`} to set
        from the space’s media: the page is not published until they are.
      </p>
    )}
    {conversion.droppedLinks.length > 0 && (
      <p className="text-ui-fg-muted">
        Not linked, their page not in the space yet:{' '}
        {conversion.droppedLinks.map(id => nodeNameOf(page, id)).join(', ')}.
      </p>
    )}
    {warnings.length > 0 && (
      <ul className="text-ui-fg-muted flex flex-col gap-1" aria-label="What authoring says">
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
