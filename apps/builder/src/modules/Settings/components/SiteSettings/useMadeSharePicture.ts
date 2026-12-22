import { useCallback, useState } from 'react';

import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

/** The draft's: the picture a published version shows is made of that version, when it is first shared. */
const VARIABLES = { environment: 'main' };

export type MadeSharePicture = {
  /** Whether this deployment makes one at all — and a backend that never heard of it answers with an error. */
  available: boolean;
  image: string | undefined;
  madeAt: number | undefined;
  making: boolean;
  /** What making it said: done, or why not. */
  said: { tone: 'success' | 'danger'; text: string } | undefined;
  make: () => Promise<void>;
};

/**
 * The picture the deployment made of the space's home page for its shared links — read, and made again on demand, for
 * when the page changed since. Nothing to show where the deployment makes none.
 */
const useMadeSharePicture = (): MadeSharePicture => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { data, error, isLoading, mutate } = useGraphQL(
    'SpaceShareImage',
    result => result?.SpaceShareImage,
    VARIABLES
  );
  const [making, setMaking] = useState(false);
  const [said, setSaid] = useState<MadeSharePicture['said']>();

  const make = useCallback(async () => {
    setMaking(true);
    setSaid(undefined);
    try {
      const response = await mutateNetwork('SpaceMakeShareImage', VARIABLES);
      if (!response.success || !response.result) {
        setSaid({
          tone: 'danger',
          text: messageOf(response.error, 'The picture could not be made, so the previous one stays.')
        });

        return;
      }

      await mutate({ SpaceShareImage: response.result }, { revalidate: false });
      setSaid({ tone: 'success', text: 'Picture made from your home page. Links you share from now on will show it.' });
    } finally {
      setMaking(false);
    }
  }, [mutate, mutateNetwork]);

  return {
    available: !isLoading && error === undefined && data?.available === true,
    image: data?.image ?? undefined,
    madeAt: data?.madeAt ?? undefined,
    making,
    said,
    make
  };
};

export default useMadeSharePicture;
