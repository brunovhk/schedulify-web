# Schedulify Web

Angular single-page application for the Schedulify service scheduling API.

## Architecture

```
browser ──/api (HttpOnly cookie)──▶ BFF (server/) ──Authorization: Bearer──▶ schedulify-api
```

`schedulify-api` is front-end agnostic and authenticates with Bearer tokens. This application adds
a small Backend for Frontend (BFF), written with Node.js built-in modules only, so that the token
never reaches browser JavaScript.

In development, `ng serve` proxies `/api` to the BFF. In production, the BFF also serves the built
application, so both share one origin.

## Security model

- The token lives in an `HttpOnly`, `SameSite=Strict` cookie limited to `/api` (`Secure` in
  production). Nothing is written to `localStorage` or `sessionStorage`.
- The login response sent to the browser contains the user only.
- `POST`, `PUT`, `PATCH` and `DELETE` requests are rejected unless their `Origin` is the
  application's, which protects against cross-site request forgery.
- Only canonical `/api/...` paths are forwarded, to a fixed upstream and with a fixed set of
  headers.

Known limitation: the API sees the BFF's address, so its login rate limit applies per email
address rather than per email address and client.

## Requirements

- Node.js 24.15 or newer
- A running instance of `schedulify-api` (default: `http://localhost:8000`)

## Getting started

```bash
npm ci
npm start
```

This starts the BFF on port 4000 and the application on `http://localhost:4200`.

To sign in with the API's demo data, use `admin@schedulify.test` and `password`.

## Configuration

| Variable     | Default                       | Description                                    |
| ------------ | ----------------------------- | ---------------------------------------------- |
| `API_URL`    | `http://localhost:8000`       | Base URL of `schedulify-api`                   |
| `APP_ORIGIN` | `http://localhost:4200`       | Origin of the application; required in prod    |
| `PORT`       | `4000`                        | BFF port                                       |
| `HOST`       | `127.0.0.1`                   | BFF listen address                             |
| `STATIC_DIR` | `dist/schedulify-web/browser` | Built application, served in production        |
| `NODE_ENV`   | _unset_                       | `production` enables static files and `Secure` |

## Production

```bash
npm run build
NODE_ENV=production APP_ORIGIN=https://schedulify.example.com npm run serve:prod
```

Serve it over HTTPS, for example behind a reverse proxy that terminates TLS.

## Scripts

| Command               | Description                                     |
| --------------------- | ----------------------------------------------- |
| `npm start`           | Start the BFF and the development server        |
| `npm run build`       | Create a production build                       |
| `npm test`            | Run application unit tests (Vitest)             |
| `npm run test:server` | Run BFF tests (`node:test`)                     |
| `npm run lint`        | Lint TypeScript and templates                   |
| `npm run typecheck`   | Type-check application, tests, templates, BFF   |
| `npm run format`      | Format files with Prettier                      |
| `npm run check`       | Run every quality gate required before a commit |

## Structure

- `server/` – Backend for Frontend
- `src/app/core/` – authentication, interceptors, guards and API configuration
- `src/app/shared/` – reusable models and form helpers
- `src/app/features/` – lazy-loaded domain features
- `src/app/layouts/` – application layouts
