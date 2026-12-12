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

## Features

- **Providers** and **Services**: searchable, filterable, paginated lists with create, edit and
  delete. The list state (page, search, filters) lives in the URL, so it survives a reload and can
  be shared.
- A provider's form chooses the services it offers; a service's form shows which providers offer
  it. The API only lets the association be changed from the provider side.
- Writes are for administrators. Staff users can browse the lists, see no management actions and
  are redirected away from the forms.
- Deleting something that has appointments is refused by the API (`409`); the message is shown as
  a notification.
- Prices are shown in US dollars (`CURRENCY_CODE` in `src/app/shared/formatters.ts`).
- **Clients**: searchable list, create and edit for everyone (only administrators delete), and a
  client page with contact details and appointment history.
- **Working hours**: each provider has a weekly schedule (days, hours and a break), editable by
  administrators and readable by everyone. The API reports conflicts with upcoming appointments.
- **Appointments**: a list filterable by day, provider, client and status, with the actions the
  API allows for each status (confirm, complete, no-show, cancel, reschedule). Booking and
  rescheduling pick from the open times the API reports for the provider, service and day.
- Every time is shown in UTC, which is how the API stores times and working hours, so a time
  never appears to fall outside a provider's hours. The pick lists on the booking screen and the
  filters on the appointments list load up to 100 clients and providers.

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
| `npm run test:e2e`    | Run the Playwright end-to-end suite (see below) |
| `npm run check`       | Run every quality gate required before a commit |

## Design system

The interface is light-only, calm and clinic-friendly, with one teal accent, the Inter variable
font (self-hosted, no CDN) and 40 px controls. Tokens live in the `@theme` block of
`src/styles.css` (`brand-*` colours, `canvas` background, control and card radii, card shadow);
components only use Tailwind utilities. Colour is never the only carrier of meaning, focus rings
are always visible, and every screen is checked with axe (WCAG 2.1 A and AA).

Reusable pieces are in `src/app/shared/ui/`: button and icon-button directives, card, badge,
avatar, page header, empty state, switch, form field with its control directive, responsive table
(a table from `lg`, cards below), menu, searchable combobox, month day picker, toasts and the
confirmation dialog.

Packages added for it, all pinned to exact versions:

| Package                              | Why                                                                  | Licence    |
| ------------------------------------ | -------------------------------------------------------------------- | ---------- |
| `@angular/cdk`                       | Overlay positioning for menu and combobox, focus trap for the drawer | MIT        |
| `@ng-icons/core`, `@ng-icons/lucide` | SVG icons; only the icons in `shared/ui/icon.ts` reach the bundle    | MIT / ISC  |
| `@fontsource-variable/inter`         | Self-hosted Inter; only the latin and latin-ext subsets are loaded   | OFL-1.1    |
| `@playwright/test` (dev)             | End-to-end tests and screenshots                                     | Apache-2.0 |
| `@axe-core/playwright` (dev)         | Automated accessibility checks                                       | MPL-2.0    |

Screenshots of every screen at 390, 768 and 1280 px, before and after, are in
`docs/screenshots/stage-5/`.

## End-to-end tests

The suite in `e2e/` drives the real application and API in three viewports (desktop 1280,
tablet 768, mobile 390). It is not part of `npm run check` because it needs the API running with
its demo data.

```bash
npx playwright install chromium   # once
npm run test:e2e
```

`npm start` is launched automatically unless the application is already running. Specs only
create records named with the `E2E` prefix, and the global teardown removes them through the API
container's `php artisan tinker`. The API repository is expected at `../schedulify-api`; set
`API_DIR` to use another folder. Without Docker the teardown only prints a warning.

## Structure

- `server/` – Backend for Frontend
- `src/app/core/` – authentication, interceptors, guards, notifications and API data services
- `src/app/shared/` – models, form helpers and the design system's UI components (`shared/ui/`)
- `e2e/` – Playwright specs, run against the real API
- `src/app/features/` – lazy-loaded domain features
- `src/app/layouts/` – application layouts
