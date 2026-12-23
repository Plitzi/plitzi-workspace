import { describe, expect, it, vi } from 'vitest';

import { resumingWebSocket } from './resumingWebSocket';

class FakeSocket extends EventTarget {
  constructor(readonly url: string) {
    super();
  }
}

const closedWith = (code: number): number => {
  // The two things it stands on of a socket: being opened by its address, and its close event.
  const Socket = resumingWebSocket(FakeSocket as unknown as typeof WebSocket);
  const socket = new Socket('wss://x.test');
  const heard = vi.fn<(event: CloseEvent) => void>();
  socket.onclose = heard;
  socket.dispatchEvent(new CloseEvent('close', { code, reason: 'why' }));

  expect(heard).toHaveBeenCalledOnce();
  expect(heard.mock.calls[0][0].reason).toBe('why');

  return heard.mock.calls[0][0].code;
};

describe('resumingWebSocket', () => {
  it('says a server in trouble as one that restarts, so the stream is opened again', () => {
    expect(closedWith(4500)).toBe(1012);
    expect(closedWith(1011)).toBe(1012);
  });

  it('leaves every other close as it is: a refused session, a normal end', () => {
    expect(closedWith(4403)).toBe(4403);
    expect(closedWith(1000)).toBe(1000);
  });

  it('tells nobody once nobody listens', () => {
    const Socket = resumingWebSocket(FakeSocket as unknown as typeof WebSocket);
    const socket = new Socket('wss://x.test');
    const heard = vi.fn();
    socket.onclose = heard;
    socket.onclose = null;
    socket.dispatchEvent(new CloseEvent('close', { code: 1011 }));

    expect(heard).not.toHaveBeenCalled();
  });
});
