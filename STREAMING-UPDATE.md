# DocuMind Frontend Update — Streaming Chat

## Changes made

1. Replaced the malformed, unused `src/services/api/chatApi.js` implementation with one maintained API module in `src/services/api.js`.
2. Added `chatApi.sendStream()` using `fetch`, `ReadableStream`, and an incremental Server-Sent Events parser.
3. Added Sanctum CSRF-cookie retrieval and the `X-XSRF-TOKEN` header for the authenticated POST stream request.
4. Connected the Chat page to Laravel's `conversation`, `sources`, `token`, `done`, and `error` SSE events.
5. Added incremental assistant-message updates, source display, abort/stop generation, and conversation history refresh.
6. Corrected conversation history to use `GET /api/conversations/{id}`.
7. Aligned upload accept types with backend validation: PDF, TXT and MD, maximum 20 MB.
8. Removed unused duplicate API modules and the unused `src/index.html` entry point.
9. Centralized the configurable backend origin and removed the hard-coded localhost URL from auth setup.
10. Excluded `.env`, `node_modules`, and other local-only material from the deliverable.

## Validation

- Babel parser successfully parsed all 9 JavaScript/JSX source files.
- A full Vite production build could not be completed in this Linux validation environment because the uploaded `node_modules` tree was created on Windows and does not contain Rollup's Linux optional binary (`@rollup/rollup-linux-x64-gnu`). Run `npm ci` on the target machine, then `npm run build`.

## Backend compatibility

The matching Laravel package exposes `POST /api/chat/stream` and emits:
- `event: conversation` with `conversation_id`
- `event: sources` with `sources`
- `event: token` with `token`
- `event: done` with `conversation_id`, `model`, and `sources`
- `event: error` with `message`

The frontend and backend must be deployed together for streaming to work.
