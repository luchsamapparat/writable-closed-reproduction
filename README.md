# Reproducing Issue #15287: Writable Closed Crash

Minimal React Router app reproduction for
[remix-run/react-router#15287](https://github.com/remix-run/react-router/issues/15287).

The `` route runs `writeReadableStreamToWritable` from `@react-router/node`
inside a React Router loader. It writes a slow `ReadableStream` to a fake
`Writable` that emits `close` mid-stream. In vulnerable versions, the helper
removes its `error` listener during cleanup and then calls `writable.destroy(error)`,
which emits an unhandled `error` event on the next tick and crashes the process.

## Reproduce

Terminal 1:

```bash
npm install
npm run build
npm start
```

Terminal 2:

```bash
npm test
```

Expected result: the client request fails with `ECONNRESET`, and the app server
exits with code 1.

Example server output:

```
[repro] Starting deterministic in-app reproduction for #15287
[repro] Caught write failure; vulnerable versions crash from the next-tick writable error. Error: Writable closed before stream finished
Error: Writable closed before stream finished
    at Writable.onClose (@react-router/node/dist/index.js:160:26)
    ...
```

## How It Works

The route loader in `app/routes/index.tsx` calls `writeReadableStreamToWritable`
with:

1. A **slow `ReadableStream`** (1 chunk per second) so the pump loop spends most
   of its time awaiting `reader.read()`.
2. A **custom `Writable`** that emits `'close'` after 1.5 seconds, simulating a
   client disconnecting mid-stream.

This triggers the exact crash sequence:

1. `'close'` fires on the writable → `onClose()` → `reject(new Error('Writable closed…'))` → **`cleanup()` removes the `'error'` listener**
2. The rejected race promise propagates → catch block runs
3. Catch calls `writable.destroy(error)` → Node's stream internals emit `'error'` on the next tick
4. **No `'error'` listener exists** (removed in step 1) → Node raises `uncaughtException` → **process exits with code 1**

## Root Cause

In `monitorWritableError`, `cleanup()` is called inside `reject()` — which runs
synchronously when `'close'` fires. This removes the `'error'` listener from the
writable. Then, in the `writeReadableStreamToWritable` catch block,
`writable.destroy(error)` emits `'error'` via `process.nextTick`. Since the
listener was already removed, this becomes an unhandled `'error'` event.
