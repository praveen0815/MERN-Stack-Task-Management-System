# Copilot Instructions

## Repository layout

- This is a MERN application split into two independent npm packages: `client/` (React/Vite) and `server/` (Express/Node).
- Run package commands from the package directory; there is no root `package.json` or monorepo command runner.
- Both packages use ES modules (`"type": "module"`).
- The server is scaffold-level infrastructure: `src/app.js` creates the Express app and mounts routers, while `src/server.js` loads environment variables and starts the HTTP listener.
- The client is scaffold-level UI: `src/main.jsx` mounts `App.jsx`, and styling is supplied through Tailwind CSS 4 with `@tailwindcss/vite`.

## Setup and environment

- Copy `server/.env.example` to `server/.env` and set `PORT` (defaults to `5000`) and `MONGODB_URI`.
- Copy `client/.env.example` to `client/.env`; `VITE_API_PROXY_TARGET` controls the Vite development proxy and defaults to `http://localhost:5000`.
- Install dependencies independently:
  - `cd client && npm install`
  - `cd server && npm install`
- Do not commit `.env` files or real MongoDB credentials. `.env` variants are excluded by `.gitignore`.

## Build and run commands

From `client/`:

- `npm run dev` - start the Vite development server.
- `npm run build` - create the production bundle in `dist/`.
- `npm run preview` - serve the production bundle locally.
- There is currently no client lint or test script.

From `server/`:

- `npm run dev` - start the API with Node watch mode.
- `npm start` - start the API once.
- `npm test` - run the full Node test suite.
- `node --test tests/health.test.js` - run the current health endpoint test by itself.
- There is currently no server build or lint script.

Run the client and server in separate terminals for end-to-end development.

## API conventions

- Mount new API routes in `src/app.js`.
- Put route definitions under `src/routes/` and export an Express `Router` as the default export.
- Public API paths use the `/api/v1/...` prefix, for example `/api/v1/health`.
- The Vite dev server proxies `/api` requests to `VITE_API_PROXY_TARGET`.
- Use JSON request/response bodies; `express.json()` is enabled globally in `src/app.js`.
- `src/server.js` is the process entry point and should remain separate from the app factory in `src/app.js` so tests can bind the app to an ephemeral port.

## Testing conventions

- Server tests use Node's built-in `node:test`, `node:assert/strict`, and native `fetch`; no test framework dependency is used.
- Test files live in `server/tests/`.
- HTTP tests listen on `app.listen(0)` and use `server.address().port`, as in `tests/health.test.js`.
- Always close the ephemeral server in `after()` cleanup.

## Client conventions

- Use React function components and JSX.
- `src/main.jsx` owns React root mounting and global CSS imports.
- `src/App.jsx` is the top-level application component.
- Tailwind CSS is imported through `src/index.css` with `@import "tailwindcss"`.
- The source tree contains feature-oriented placeholder directories under `src/features/`, plus `src/pages/`, `src/components/`, `src/app/`, and `src/lib/`. Place implementation in the area matching the feature boundary rather than mixing it into `App.jsx`.
