import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

/**
 * This builder's id among the sessions open on a space, from its first render: the server publishes each edit with it
 * and keeps it from the session that made the edit. Made in an effect, it came after the first render — the client
 * made then (with the stored id, or none) opened the live stream, the next one sent the edits, and each edit came back
 * to its own builder: a variable added was listed twice. A new id for another space (`webId`), never within one.
 */
const useInstanceId = (webId: number): string => {
  const [held, setHeld] = useState(() => ({ webId, id: uuidv4() }));
  if (held.webId === webId) {
    return held.id;
  }

  const next = { webId, id: uuidv4() };
  setHeld(next);

  return next.id;
};

export default useInstanceId;
