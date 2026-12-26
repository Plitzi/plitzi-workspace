import { useEffect, useState } from 'react';

import { unpacked } from './packedText';

import type { PagePicture } from './pagePicture';

type Page = PagePicture & { kind: 'page' };

/** Still: what moves in stands where it ends. */
const STILL =
  '<style>*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}html{overflow:hidden!important}</style>';

const written = (head: string, body: string): string => `${head}${STILL}${body}`;

/** A picture's page as a frame draws it: at once, or once it is read when it was kept packed. Only one `wanted` is. */
const usePageHtml = (page: Page | undefined, wanted: boolean): string | undefined => {
  const [read, setRead] = useState<{ page: Page; html: string }>();
  const isText = page !== undefined && typeof page.head === 'string' && typeof page.body === 'string';

  useEffect(() => {
    if (!page || !wanted || isText) {
      return undefined;
    }

    let current = true;
    void Promise.all([unpacked(page.head), unpacked(page.body)]).then(([head, body]) => {
      if (current) {
        setRead({ page, html: written(head, body) });
      }
    });

    return () => {
      current = false;
    };
  }, [isText, page, wanted]);

  if (!page || !wanted) {
    return undefined;
  }

  if (typeof page.head === 'string' && typeof page.body === 'string') {
    return written(page.head, page.body);
  }

  return read?.page === page ? read.html : undefined;
};

export default usePageHtml;
