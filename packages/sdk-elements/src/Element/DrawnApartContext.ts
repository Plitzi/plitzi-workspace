import { sharedContext } from '@plitzi/sdk-shared/react';

/**
 * Whether this part of the page is inside a server element drawn apart from a kept shell (`SSRRscData.drawnApart`):
 * the page server's alone. Only the outermost has a boundary — the resume draws what is inside it whole, and a boundary
 * there would reach the browser, which hydrates the page with none.
 */
const DrawnApartContext = sharedContext<boolean>('DrawnApartContext', false);

export default DrawnApartContext;
