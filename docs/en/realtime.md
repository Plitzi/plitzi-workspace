# Realtime channels

A practical guide to **channels**: topics a page subscribes to and publishes on, delivered to every other page on
the same topic within milliseconds — cursors, presence, a game's moves, a board's saved shapes. The server is the only
way in and out: it authorises, stamps and rate-limits every message, and moves it through a **pub/sub adapter** the
deployment chooses.

The reasoning behind each rule lives beside the code that enforces it — the RFC this grew out of (0018) was deleted
when it shipped, and is in the history (`git log -- docs/rfc`). The whole of it in use is
[Pizarra](https://pizarra.plitzi.app), the collaborative whiteboard on the platform.

---

## 1. What exists, and when to reach for it

| You need                                                 | Use                                 |
| -------------------------------------------------------- | ----------------------------------- |
| Data that changes every minute or so                     | A provider's `refreshSeconds`       |
| One caller watching one long run                         | A server action in `mode: 'stream'` |
| Every page on something to see what any of them did, now | **A channel**                       |
| State every screen shows, there when a page opens        | **A channel that retains**          |

A channel is two roads, and a space usually needs both:

- **`publish: 'server'`** — only a flow's `realtime.publish` step may speak. What arrives was validated and saved
  first: a board's elements, a game's authoritative state, a score.
- **`publish: 'clients'`** — pages speak directly. What is cheap and ephemeral: a cursor, "typing…", a live drag.

---

## 2. Declaring channels

A topic nothing declares is refused — by the server, and by `authorSpace` before it ever is. The space declares
**patterns**; `{name}` is one segment a page fills in:

```ts
export const space: SpaceSpec = {
  // …
  channels: {
    'board:{id}': { access: { mode: 'public' }, publish: 'server' },
    'room:{id}': {
      access: { mode: 'public' }, // or { mode: 'session' }, or { mode: 'role', permissions: [...] }
      publish: 'clients', // the default
      presence: true, // members, their state, join and leave — and counted by the server: ctx.presence(topic)
      maxMessageBytes: 8192, // 4096 when absent: the JSON of `data`
      messagesPerSecond: 40 // 30 when absent: per connection
    }
  }
};
```

`access` is the vocabulary server actions use, checked when a page subscribes and again when it publishes. A topic is
letters, digits and `:_-.`, at most 128 characters; a `{name}` segment never contains a `:`. It is stored in the
schema as `settings.channels`.

An agent declares them over MCP with `patchSettings { channels: { … } }`, merged pattern by pattern (`null` removes
one). Every writer is held to the same check — `channelProblems` in `@plitzi/sdk-shared/realtime` — which authoring
refuses on, `lintSpace` reports (`channel-declaration`) and the MCP answers with. In the builder they are
**Settings → Realtime** (`apps/builder/src/modules/Channels`), which saves only when that check passes and says what it
found under the channel otherwise.

### Private channels: `grant: true`

`access` decides *who* may open a channel — anyone, a signed-in visitor, a role. It does not decide *which* topic: a
public `order:{id}` channel is open to anyone who knows an order's id. A channel declared **`grant: true`** opens a
topic only for a page that brings a **grant** for it, which a flow hands out with the `realtime.grant` task after
deciding the visitor may be there — a password checked, an invitation, the order's owner:

```ts
channels: { 'order:{id}': { access: { mode: 'session' }, grant: true } }

defineAction({
  id: 'order-follow',
  trigger: { type: 'call', access: 'session', input: { order: { type: 'text' } } },
  steps: [
    { id: 'mine', task: 'connector.read', /* … the order, if it is this user's … */ },
    { id: 'let', task: 'realtime.grant', params: { topic: 'order:{{ input.order }}', ttlSeconds: '86400' } }
  ],
  output: '{ "grant": "{{ let.grant }}" }'
});
```

The page binds the channel's `grant` to what the action answered (below). Knowing the topic opens nothing; a grant
opens exactly its topic, of this space, for its lifetime — a day unless the step says otherwise, thirty at most. Kept
in the store the server's actions use, so a grant one replica issued opens the topic on any other. A new topic — a
version in its name, `board:{id}.v2` — is how a password change shuts out whoever had the old one. A deployment's
own task grants through `ctx.grant(topic, ttlSeconds)`. `lintSpace` reports a `channel` element on a `grant: true`
topic with no grant (`channel-grant`): the server would refuse it every time.

A grant is asked for at the door; to take one back, **`realtime.revoke { topic, grant }`** — the grant named (one
person out of a room), or, naming none, every grant for the topic, the ones in use and the ones not used yet. Whoever
is on the topic with a revoked grant, on any replica, is let go of it at once: their page hears `$revoked` (from
`server`, through `onMessage`), the others on a presence channel hear them leave, and `useChannel` reports it
`connected: false`. Getting back in takes a new grant from the action that decides who may. `ctx.revoke(topic, grant)`
from a deployment's own task.

### State every screen shares: `retain: true`

What the server keeps and every screen shows — a dashboard's lists, a board's settings — is a
channel declared **`retain: true`**, on which only the server speaks (`publish: 'server'`, which `channelProblems`
requires: a page that could publish there would rewrite every screen's state unchecked). The server keeps the latest
message of each **type** on a topic and hands them to every page that joins, so a page needs no read of its own and
the project no copy in `state`:

```ts
channels: { desk: { access: { mode: 'session' }, publish: 'server', retain: true } }

await ctx.publish('desk', 'lists', lists); // kept, and said to every page on it
await ctx.publish('desk', 'lists', null); // forgotten

channel({ id: 'desk', topic: 'desk', children: [lists({ id: 'lists', bind: { lists: 'desk.retained.lists' } })] });
```

How it holds (`packages/sdk-actions/src/realtime/retained.ts`):

- **Kept where the grants are**: the store the server's actions use for `kv` (`realtime-retained:<space>:<env>:<topic>`,
  one JSON value per topic), so every replica hands a joining page the same. Written by compare-and-swap, so two types
  said at once are both kept; kept before it is said, so a publish refused — over **64 types** or **512 KB** a topic —
  sends nothing.
- **Handed after joining**: `hub.connect` subscribes the connection to the topic first and reads what is kept after,
  so nothing said in between is lost. A message heard live and then handed again arrives twice, in either order; the
  page keeps the newer of a type by its `at`.
- **Marked**: every message on such a channel, live or handed on joining, carries `retained: true`. It reaches the
  page's `onMessage` like any other — a flow that keeps state from messages starts from what is kept.
- **Handed to whoever listens late**: the server hands what it keeps once per connection, to the listeners the page had
  then. Every listener of a topic on one page shares one subscription (`trackPresence`,
  `packages/sdk-shared/src/realtime/presence.ts`), which keeps the newest of each type it heard and hands it, marked
  `replayed`, to a listener that comes later — a plugin's `useChannel` mounted after an in-site navigation, beside the
  page's `channel` element on the same topic.

### A job's own topic: `$job:<id>`

A job of the space's functions says how it goes on a topic of its own, which no space declares: **`$job:<id>`**, kept
(`retained`, type `job`) for a page that joins late and forgotten 30 days after it last changed. Its door is the job:
whoever started it may always open it, anyone else as the job's `watch` says — a channel's access, read against the
visitor's permissions in the space. A job of another space, or none by that id, is refused as `undeclared`. Open it
with `useJob(id)`, or a `channel` element with `topic: '$job:{{ id }}'` (`<channel>.retained.job`) — see
[Functions § Jobs](./functions.md#6-jobs-work-longer-than-a-request).

---

## 3. On a page: the `channel` element

A provider, like `apiContainer`: it renders no element of its own unless given a `subType`, and its descendants bind
to its source.

|                       |                                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attributes            | `topic` — usually a template: `room:{{ id }}` (a route param) · `grant` — for a private channel, what the action that let this visitor in answered · `presence` — the state this page announces (an object from a binding, or JSON) · `keep` — how many messages its source holds (20) |
| Source `channel_<id>` | `connected`, `me` (this page's name on the channel), `members` (`from`, `user`, `state`, `me`), `messages` (the last `keep`), `last`, `retained` (on a `retain: true` channel: the latest data of each type) |
| Triggers              | `onMessage` (`type`, `data`, `from`, `user`, `at`), `onJoin`, `onLeave` (`from`, `user`, `state`) |
| Callbacks             | `publish({ type, data })`, `setPresence({ data })`                                                                                                                                                |

```ts
channel({
  id: 'room',
  topic: 'room:{{ id }}',
  keep: 0,
  bind: { presence: 'computed.me' }, // { name, color }, announced again whenever it changes
  children: [
    list({ id: 'people', source: 'controlled', bind: { items: 'room.members' }, children: [listItem({ children: [avatar()] })] })
    // …
  ]
});

// A flow elsewhere, speaking on it:
[onClick(), publishOn('room', 'reaction', { emoji: '🎉' })][
  // Changing what this page announces:
  (onClick(), announceOn('room', { name: '{{ state.name }}', away: true }))
];
```

`onMessage` fires for the channel's own vocabulary only; `$presence`, `$join` and `$leave` are the element's to keep
(`members`) and arrive as `onJoin`/`onLeave`. `onJoin` fires for somebody who came AFTER this page, once they have
announced who they are — with the `state` they announced, so a flow can greet them by name
(`{{ arrived.state.name }} joined`); those already there when the page opened are its `members`, not arrivals.
`onLeave` fires when somebody goes — the server says so, or they have not been heard for a minute — with the `state`
they last announced. A page that never announces anything is not a member, and neither arrives nor leaves. Nothing
connects in the builder, or anywhere the page has no server.

### Server announcements, read by a flow

A `publish: 'server'` channel is read the same way — the page just cannot send on it:

```ts
channel({
  id: 'feed',
  topic: 'board:{{ id }}',
  keep: 0,
  flows: [
    [named('heard', on('onMessage')), when({ field: 'heard.type', operator: '=', value: 'title' }, reloadApi('board'))]
  ]
});
```

---

## 4. In a plugin: `useChannel`

A component moving sixty cursors a second reads the channel through the hook, not through flows — messages arrive
through a callback, so they re-render nothing:

```tsx
import { useChannel } from '@plitzi/plitzi-sdk';

const room = useChannel(roomTopic, { grant, onMessage: message => drawCursor(message.from, message.data) });
room.publish('pointer', { x, y }); // Promise<boolean>: false when refused or offline
room.members; // who is here, with what they announced
room.connected; // for a "reconnecting…" state, or to re-read after a drop
room.retained; // on a `retain: true` channel: the latest data of each type, as state — it re-renders
```

A page left open for days keeps its connection: it opens again after a drop, while the server answers 5xx or 429 (a
release — any other refusal ends it), as the network comes back, after the computer slept, and when a stream has said
nothing for 45 s, its pings included. What was said meanwhile is not replayed: a page that must not miss it reads its
data again (an apiContainer's `refreshSeconds` does, at once when the page is shown again behind its time).

A page has **one connection**, whatever listens: every element and plugin share it, and topics mounted together open
it once. A topic more — the next page after a navigation listening to its own — opens a new connection with every topic,
and the one it replaces keeps hearing until the new one is let in (`ready`): what is said meanwhile arrives, once (a
message both connections hear is delivered on the first; a header's unread badge missed the event its own thread page
caused while the connection was swapped). A page is also **one member** of a topic — a plugin and a `channel` element on the same topic share its
presence, and a listener that starts late begins with everyone already known.

A plugin should check `message.from === 'server'` before trusting a message it acts on. On a channel declared
`publish: 'server'` no page can send, but the component cannot see the declaration — the check costs nothing.

---

## 5. From the server: `realtime.publish`

A task, so any action can say what it did:

```ts
defineAction({
  id: 'board-apply',
  trigger: { type: 'call', access: 'public', input: { board: { type: 'text' }, ops: { type: 'json' } } },
  steps: [
    { id: 'apply', task: 'board.apply' },
    {
      id: 'announce',
      task: 'realtime.publish',
      params: { topic: 'board:{{ input.board }}', type: 'elements', data: '{{ apply.settled }}' }
    }
  ]
});
```

On a `publish: 'server'` channel it is the only way in. Its messages carry `from: 'server'`. A deployment's own
task publishes through `ctx.publish(topic, type, data)` — scoped to the space and environment of the run, and
refused for a topic the space does not declare.

---

## 6. The wire

A page connects one of two ways, and the server serves both at the same address. The deployment says which pages
use:

```ts
createPlatform({ /* … */, realtime: { transport: 'websocket' } });   // 'sse' when absent
```

|               | Server-Sent Events (`sse`)                     | WebSocket (`websocket`)                              |
| ------------- | ---------------------------------------------- | ---------------------------------------------------- |
| Receiving     | one stream                                     | one socket                                           |
| Publishing    | a `POST` per message, with the stream's secret | a frame on the same socket, answered by an `ack`     |
| Works through | anything that passes HTTP, HTTP/2 included     | HTTP/1.1 — node has no WebSockets over HTTP/2        |
| Reach for it  | pages that mostly listen                       | pages that send many small messages: cursors, a game |

A page told to use a socket falls back to the stream by itself, for good, the first time one closes before it was
ready — behind HTTP/2, a proxy that drops upgrades, or a refusal (which a browser does not let a page read; the stream
then says which it was). Both carry the same topics, rules, limits and messages.

**A socket checks where the page is.** A browser opens a WebSocket to any address from any site, carrying that
address's cookies, and CORS does not apply to it. So a socket whose page is on another origin is refused (`403`,
`foreign`), unless the deployment lists that origin: `realtime: { allowedOrigins: ['https://app.example.com'] }`.
Without this, another site could open a `session` channel with a visitor's session and read it.

**A worker publishes, and serves no page.** The channels are the page servers' (`createServer`, `createPlatform`,
`engineOnWorker`): a worker (`createWorker`) takes no `realtime`, and what its runs and jobs publish, grant, revoke and
read of presence goes through its `redis`, shared with the page servers, which pass it on to the pages. It listens to
nothing: holding no page's connection, it relays no publish between replicas and counts nobody on a topic. Without a
`redis` it says so as it starts — what it publishes then reaches only page servers of its own fleet, on its machine.

### Server-Sent Events

- `GET /_realtime?topics=board:7f3a,room:7f3a&grants=…` — Server-Sent Events, 1 to 8 topics, with the grants for
  those of private channels. Each topic is authorised on its own: the first event, `ready`, names the connection,
  gives it a secret for publishing, and lists what was `refused` and why (`undeclared`, `unauthenticated`,
  `forbidden`, `ungranted`). All refused is a `403`. A topic let go of later — a revoked grant — is told with a
  `$revoked` message on it.
- `POST /_realtime` `{ token, topic, type, data }` — a publish, answered by whichever replica holds the stream. `204`,
  or `401` (no replica holds that connection — it restarted), `403` (`not_subscribed`, `server_only`), `422` (a `$` type, a bad topic), `413` (too big), `429` (too
  fast), `503` (`unavailable`: the pub/sub under it did not deliver it — send it again).

### WebSocket

- `GET /_realtime?topics=…` with `Upgrade: websocket` — refused in HTTP exactly as the stream is (`403`, `404`, `422`)
  before anything switches. Once open, the first frame is `{ "event": "ready", "data": { connection, topics, refused } }`
  — no secret: the socket is the credential.
- A publish is a frame `{ id, topic, type, data }`; the server answers `{ "event": "ack", "data": { id, ok, status,
reason? } }` with the status and reason the `POST` would have had. Messages arrive as `{ "event": "message", data }`.
- The server pings every 25 seconds and closes a socket that did not answer the last one, or one that stopped reading
  (over 1 MB waiting).

### What subscribers receive

What every subscriber receives is stamped by the server, never taken from the sender:

```ts
type RealtimeMessage = {
  topic: string;
  type: string; // the sender's vocabulary
  data: unknown;
  from: string; // the connection, as the server named it — or 'server'
  user?: { id: number; name: string }; // when the connection carries a session
  at: number; // server time, ms
  echo?: true; // the sender asked to hear it too
  retained?: true; // on a `retain: true` channel: kept, and handed again to every page that joins
};
```

**Presence** is kept by the connections, not stored: a member announces its state (`$presence`) when it sets it, when
somebody new arrives (`$join`) and every 20 seconds; the server says `$leave` when a connection closes; a member heard
from in none of those ways for 65 seconds is gone.

**Delivery is at most once**, and nothing is replayed but what a `retain: true` channel keeps — handed again on every
(re)connection. A page that was disconnected re-reads anything else it shows — the whiteboard's canvas fires `onResync`
when its channel comes back, and the page reloads the board.

---

## 7. The adapter

Transport only — strings in, strings out. Everything above (who may, how big, how often, who sent it) is decided once,
for every deployment:

```ts
type PubSubAdapter = {
  publish: (topic: string, message: string) => Promise<void>;
  subscribe: (topic: string, listener: (message: string) => void) => Promise<() => Promise<void>>;
};
```

```ts
import { createMemoryPubSub, createRedisPubSub } from '@plitzi/sdk-kernel/pubsub';
import { createPlatform } from '@plitzi/sdk-server/platform';

createPlatform({ /* … */, realtime: { pubsub: createMemoryPubSub() } });   // the default, when `realtime` is absent
createPlatform({ /* … */, redis: { client: () => redis, prefix: 'myapp:' } }); // the deployment's Redis, under `myapp:rt:`
createPlatform({ /* … */, realtime: { pubsub: createRedisPubSub({ publisher: redis, subscriber: redis.duplicate() }) } });
createPlatform({ /* … */, realtime: false });                             // no `/_realtime` at all
```

- **`createMemoryPubSub()`** — one process, and its workers: a publish is also a fleet broadcast, delivered by every
  worker to its own pages. A second **replica** shares nothing with it.
- **`redis`** — the Redis the deployment's processes share (`apps/server/README.md` § Several replicas): the channels
  go over it, a publish while it is not connected refused rather than heard by this process alone — and the `kv` the
  channels keep grants and presence in is there too.
- **`createRedisPubSub({ publisher, subscriber, prefix? })`** — over clients the deployment hands it; a subscribing
  Redis connection can do nothing else, hence two. The client types are structural (what `ioredis` already is), so
  `@plitzi/sdk-server` carries no Redis dependency.
- **Anything else** — NATS, Postgres `LISTEN/NOTIFY`, a cloud service — is one object of those two methods.

Each process holds one adapter subscription per topic, however many pages share it; topics are namespaced by space and
environment before they reach the adapter.

**An actions runner that serves no pages** — one a deployment makes with `createActionsModule` (`@plitzi/sdk-actions`):
a queue consumer, an API process answering test runs — has no channels of its own, and a job it takes that publishes
(`ctx.publish`, `realtime.publish`) fails there on every attempt. Give it the page servers' own: the same `redis` (or
the same `pubsub` and `kv`), so what it says reaches every page they hold open. It is a publisher only, as a worker is:
it serves no page, so it listens to nothing — what it publishes, grants and reads of presence go through those stores.

```ts
import { createActionRealtime, createActionsModule } from '@plitzi/sdk-actions';

createActionsModule({ adapters: { space }, redis, realtime: createActionRealtime({ document: space.document, redis }) });
```

A runner that takes jobs without it says so as it starts, naming both ways out — this one, or `jobs: { workers: 0 }` to
leave the jobs to the page servers.

**Behind a balancer.** No affinity is needed. A WebSocket's publishes are frames on its own socket. A Server-Sent
Events stream's are `POST`s carrying the stream's token, which only the replica holding the stream knows: one that
reaches another replica is relayed over the `pubsub` to the one that holds it, and answered as that one answers its
own — the connection's rate and presence are its. Past a short wait with no replica answering, `401 not_connected`.
The relay needs the replicas to share the `pubsub`, as every message already does.

---

## 8. Patterns

- **Validate, keep, then announce.** State everyone must agree on goes through an action whose last step is
  `realtime.publish`, on a `publish: 'server'` channel. The page draws its own change at once and treats the
  announcement as the confirmation.
- **Converge on conflict.** Announce what the store now holds for everything a change touched — the winner, not the
  request — and a page whose edit lost corrects itself when the answer lands. The whiteboard resolves per element:
  higher `version` wins, a tie goes to the lower `nonce`, the same rule on the server and every screen.
- **Roll back on refusal.** When the action fails, drop the edits it never confirmed (`onFlowError` → the canvas's
  `rollback`): what it refused never reached anybody else.
- **Private by grant, not by name.** A topic that only some visitors may hear goes on a `grant: true` channel, with the
  grant handed out by the action that decided they may — never behind a name that is hard to guess.
- **Throttle at the source.** A pointer sends at most every 50 ms and always its latest position; declare
  `messagesPerSecond` with room above what the page sends, not equal to it.
