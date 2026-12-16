# DocuMind Frontend

React 18 + Vite frontend for the DocuMind Laravel API.

## Requirements

- Node.js 20+
- npm
- DocuMind Laravel backend running at `http://127.0.0.1:8000`

## Install and run

```powershell
Copy-Item .env.example .env
npm install
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173`.

For a production build:

```powershell
npm run build
npm run preview
```

## Environment

`.env.example` contains:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Set this to the Laravel origin only. Do not append `/api`.

Use the same hostname consistently for the frontend and backend. The example uses `127.0.0.1` for both; do not switch between `localhost` and `127.0.0.1` during a Sanctum session.

## Laravel Sanctum requirements

The backend must enable Sanctum's stateful API middleware and allow the frontend origin with credentials.

Example Laravel `.env` values:

```env
APP_URL=http://127.0.0.1:8000
SANCTUM_STATEFUL_DOMAINS=127.0.0.1:5173
SESSION_DOMAIN=127.0.0.1
```

For local development, configure CORS to allow `http://127.0.0.1:5173` with credentials. Include the `api/*` and `sanctum/csrf-cookie` paths.

After changing Laravel configuration:

```powershell
php artisan optimize:clear
```

The frontend uses Sanctum cookie authentication. It does not store bearer tokens in `localStorage`.

## API integration

The frontend expects these authenticated routes:

- `GET /api/user`
- `POST /api/logout`
- `GET /api/dashboard`
- `GET /api/documents`
- `POST /api/documents`
- `DELETE /api/documents/{id}`
- `POST /api/chat`
- `POST /api/chat/stream`
- `GET /api/conversations`
- `GET /api/conversations/{id}`
- `GET /api/settings`
- `PUT /api/settings`

The streaming chat endpoint returns Server-Sent Events. The client uses `fetch()` and `ReadableStream` because chat is a POST request with a JSON body and Sanctum cookie/CSRF headers.

Supported upload formats are PDF, TXT and Markdown (MD), with a 20 MB maximum per file, matching the backend request validation.

## Project structure

```text
src/
  components/       Protected route
  context/          Sanctum authentication state
  pages/             Login and registration
  services/
    api.js           API functions and streaming SSE client
    api/client.js    Shared Axios client
  App.jsx            Workspace, documents and chat UI
  main.jsx           React entry point
```

## Streaming behavior

- The user question is submitted to `POST /api/chat/stream`.
- Laravel emits `conversation`, `sources`, `token`, `done` and `error` events.
- The UI appends each token to the in-progress assistant message.
- The Stop button aborts the browser request.
- A completed response remains in the conversation history on the backend.

The backend must expose the matching streaming route and SSE event names. If the backend route is missing, use the corresponding updated DocuMind Laravel package.
