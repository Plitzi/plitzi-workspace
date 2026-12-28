---
'@plitzi/cli': patch
---

## Server and functions

- **A functions runner no longer keeps for good an invocation whose code could not be read.** When the platform could not
  read a space's functions — its storage not answering — it hung up, and the runner went on waiting for the code: each one
  held an isolate and its memory until the runner restarted, and a runner with enough of them turned every run away. Now
  the invocation ends as the platform goes away, or as its run is aborted, and its room is free at once. Upgrade the
  runners (and the spaces' runtimes); nothing else changes.
- **One request's network error no longer ends the server.** A guarded request to a name with IPv6 addresses alone, from
  a network without IPv6, failed before anything was listening to it: the error was nobody's and took the whole worker
  down, every space's runs with it. The request now fails by itself, in the run that made it. And a server that closes
  with `closeOnSignals` goes on past a connection's error nobody caught, saying it in the log; any other uncaught error
  still ends it. A deployment with its own `uncaughtException` handler asks `isStraySocketError` there
  (`@plitzi/sdk-kernel/http`).

## Pages

- **A page kept from guests as if it did not exist (`whenRefused: 'notFound'`) opens for a visitor whose session had
  expired.** The server found nobody and answered "not found"; the page renewed the session as it started, and stayed at
  "not found" until somebody reloaded it. Now the server is asked again, once, as soon as the session is renewed.
