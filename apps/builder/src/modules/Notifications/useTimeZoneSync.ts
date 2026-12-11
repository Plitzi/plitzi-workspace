import { useEffect } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { browserTimeZone } from './helpers';

/** The reader's zone kept as their browser's, once a builder opens: what their digest's 8:00 is read by. */
const useTimeZoneSync = () => {
  const { query, mutate } = useBuilderNetwork();

  useEffect(() => {
    let live = true;
    void query('NotificationPrefs', {}, 'network-only', true).then(answer => {
      const zone = browserTimeZone();
      if (live && answer.result && answer.result.NotificationPrefs.timeZone !== zone) {
        void mutate('SetNotificationPrefs', { timeZone: zone }, true);
      }
    });

    return () => {
      live = false;
    };
  }, [mutate, query]);
};

export default useTimeZoneSync;
