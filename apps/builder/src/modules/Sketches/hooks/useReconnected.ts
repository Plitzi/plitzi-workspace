import { useEffect } from 'react';

/** Reads again what could not be read, as the browser is back on the network: nobody has to reload the builder. */
const useReconnected = (failed: boolean, read: () => Promise<void>): void => {
  useEffect(() => {
    if (!failed) {
      return undefined;
    }

    const handleOnline = () => void read();
    window.addEventListener('online', handleOnline);

    return () => window.removeEventListener('online', handleOnline);
  }, [failed, read]);
};

export default useReconnected;
