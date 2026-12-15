/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters -- an event's payload type is the caller's to name:
   the codec writes and reads bytes, and says what it carries as the type it is handed */

import type { WorkingPlace } from '../branches';
import type { SubscriptionCollaborator, SubscriptionCollaboratorGone } from '../types';

export enum RTEventCloseCode {
  NORMAL = 1000,
  AWAY = 1001,
  ABNORMAL = 1002,
  UNSUPPORTED = 1003,
  UNKNOWN = 4000,
  NOT_AUTHORISED = 4001,
  INSTANCE_ID_NOT_FOUND = 4002,
  USER_TOKEN_NOT_FOUND = 4003,
  /**
   * The person's session refused the credential the socket was opened with — expired, or replaced by a renewal — not
   * the space or the role: the client renews and opens it again with the renewed one. Its reason is the refusal's
   * (`expired`, `revoked`…). `NOT_AUTHORISED` stays what no renewal changes.
   */
  SESSION_REFUSED = 4004
}

export enum RTEvent {
  INIT = 0,
  KA = 1,
  MOUSE = 10,
  ELEMENT = 11,
  COLLABORATOR_CONNECTED = 12,
  COLLABORATOR_DISCONNECTED = 13,
  /** Who is in a sketch and what they do there: pointers, views, selections and what is being moved. */
  SKETCH = 14,
  /**
   * A builder leaving its room for another place of the space — the draft, or a branch of it — sent before it goes:
   * the room it leaves is told where (`COLLABORATOR_DISCONNECTED`'s `movedTo`), and whoever follows it goes along.
   * Never broadcast as it is: the server answers it for the room.
   */
  MOVE = 15
}

/** A box on a sketch page, as presence carries one being moved. */
type PresenceBox = { x: number; y: number; width: number; height: number; rotation: number };

/**
 * What a person does on a sketch, as it travels: where their pointer is (the sketch's own coordinates — the same on
 * every screen at any zoom, as Pizarra's), what they look at and have selected, and what they are moving while they
 * move it (streamed while it lasts; the sketch is written once, when it ends). Nothing of it is kept.
 */
export type SketchPresence =
  | { action: 'pointer'; sketchId: string; x: number; y: number }
  | { action: 'leave'; sketchId: string }
  | {
      action: 'view';
      sketchId: string;
      /** The middle of the view, on the sketch; `width` and `height` what it shows of it. */
      x: number;
      y: number;
      zoom: number;
      width?: number;
      height?: number;
      pageId?: string;
      nodeIds: string[];
      /** What else is selected: several pages at once, notes, references — what a page in hand does not say. */
      pageIds?: string[];
      noteIds?: string[];
      referenceIds?: string[];
    }
  | { action: 'moving'; sketchId: string; pageId: string; boxes: Record<string, PresenceBox> }
  /** A moment, shown to everyone and kept by no one: the laser where it points, words said at the cursor, a reaction. */
  | { action: 'laser'; sketchId: string; x: number; y: number }
  | { action: 'say'; sketchId: string; x: number; y: number; text: string }
  | { action: 'react'; sketchId: string; x: number; y: number; emoji: string };

export const isRTEvent = (value: unknown): value is RTEvent => {
  return typeof value === 'number' && value in RTEvent;
};

export const isRTEventCloseCode = (value: unknown): value is RTEventCloseCode => {
  return typeof value === 'number' && value in RTEventCloseCode;
};

export type RTMessageManagedClient =
  | { type: RTEvent.INIT; payload: undefined }
  | { type: RTEvent.KA; payload: undefined }
  | {
      type: RTEvent.MOUSE;
      payload:
        | { action: 'mouseEnter'; rootId: string }
        | { action: 'mouseLeave'; rootId: string }
        // The position is relative to the element `anchorId`, never absolute: peers differ in viewport size,
        // zoom and scroll, so only an element-relative value means the same thing on both ends. `x`/`y` are
        // ratios inside its box (0..1) and `dx`/`dy` pixels outside it, which is what keeps a pointer hovering
        // near an element from being scaled by a box the peer sizes differently. Absent `anchorId` the position
        // cannot be resolved and is ignored.
        | {
            action: 'mouseMove';
            x: number;
            y: number;
            dx: number;
            dy: number;
            zoom: number;
            rootId: string;
            anchorId?: string;
          };
    }
  | {
      type: RTEvent.ELEMENT;
      payload: { action: 'hovered'; rootId: string; id?: string } | { action: 'selected'; rootId: string; id?: string };
    }
  | { type: RTEvent.COLLABORATOR_CONNECTED; payload: SubscriptionCollaborator }
  | { type: RTEvent.COLLABORATOR_DISCONNECTED; payload: SubscriptionCollaboratorGone }
  | { type: RTEvent.SKETCH; payload: SketchPresence }
  | { type: RTEvent.MOVE; payload: { to: WorkingPlace } };

export type RTMessageManagedServer =
  | { type: RTEvent.INIT; payload: { collaborators: SubscriptionCollaborator[] } & { instanceId: string } }
  | { type: RTEvent.KA; payload: undefined }
  | {
      type: RTEvent.MOUSE;
      payload:
        | { action: 'mouseEnter'; rootId: string; instanceId: string }
        | { action: 'mouseLeave'; rootId: string; instanceId: string }
        | {
            action: 'mouseMove';
            x: number;
            y: number;
            dx: number;
            dy: number;
            zoom: number;
            rootId: string;
            instanceId: string;
            anchorId?: string;
          };
    }
  | {
      type: RTEvent.ELEMENT;
      payload:
        | { action: 'hovered'; rootId: string; id?: string; instanceId: string }
        | { action: 'selected'; rootId: string; id?: string; instanceId: string };
    }
  | { type: RTEvent.COLLABORATOR_CONNECTED; payload: SubscriptionCollaborator }
  | { type: RTEvent.COLLABORATOR_DISCONNECTED; payload: SubscriptionCollaboratorGone }
  | { type: RTEvent.SKETCH; payload: SketchPresence & { instanceId: string } }
  | { type: RTEvent.MOVE; payload: { to: WorkingPlace; instanceId: string } };

/** What a message of one event carries, as the server sends it. */
export type RTPayload<E extends RTEvent> = Extract<RTMessageManagedServer, { type: E }>['payload'];

/** A listener for one realtime event, handed what that event carries. */
export type RTCallback<E extends RTEvent = RTEvent> = (payload: RTPayload<E>) => void;

export type RTMessage<T = unknown> = {
  type: RTEvent;
  payload: T;
};

/**
 * Realtime binary codec (no globals)
 */
export default class RTCodec {
  private readonly encoder: TextEncoder;
  private readonly decoder: TextDecoder;

  constructor() {
    this.encoder = new TextEncoder();
    this.decoder = new TextDecoder();
  }

  /**
   * Encode ANY payload to binary
   *
   * | 1 byte | 4 bytes | N bytes |
   * | type   | length  | payload |
   */
  encode<T>(type: RTEvent, payload?: T): ArrayBuffer {
    const hasPayload = payload !== undefined;

    const json = hasPayload ? JSON.stringify(payload) : '';
    const payloadBytes = hasPayload ? this.encoder.encode(json) : new Uint8Array(0);

    const buffer = new ArrayBuffer(1 + 4 + payloadBytes.length);
    const view = new DataView(buffer);

    view.setUint8(0, type);
    view.setUint32(1, payloadBytes.length);

    if (payloadBytes.length > 0) {
      new Uint8Array(buffer, 5).set(payloadBytes);
    }

    return buffer;
  }

  /**
   * Decode binary to typed message
   */
  decode<T = unknown>(data: ArrayBuffer): RTMessage<T> {
    const view = new DataView(data);

    const type = view.getUint8(0);
    // A frame this codec has no event for is as unreadable as one whose payload is not JSON: refused the same way.
    if (!isRTEvent(type)) {
      throw new Error(`RTCodec: unknown event ${String(type)}`);
    }

    const length = view.getUint32(1);
    if (length === 0) {
      return { type, payload: undefined as T };
    }

    const payloadBytes = new Uint8Array(data, 5, length);
    const payload = JSON.parse(this.decoder.decode(payloadBytes)) as T;

    return { type, payload };
  }
}

let rtCodecInstance: RTCodec | undefined = undefined;

export const setInstance = (instance?: RTCodec) => {
  rtCodecInstance = instance;
};

// overloads
export function getInstance(autoInit?: true): RTCodec;
export function getInstance(autoInit: false): RTCodec | undefined;
export function getInstance(autoInit = true) {
  if (autoInit && !rtCodecInstance) {
    rtCodecInstance = new RTCodec();
  }

  return rtCodecInstance;
}
