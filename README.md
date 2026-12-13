<p align="center">
  <img src="docs/screenshots/cover.png" alt="Schedulify Web: scheduling for clinics and studios" width="860">
</p>

# Schedulify Web

[![CI](https://github.com/brunovhk/schedulify-web/actions/workflows/ci.yml/badge.svg)](https://github.com/brunovhk/schedulify-web/actions/workflows/ci.yml)
[![E2E](https://github.com/brunovhk/schedulify-web/actions/workflows/e2e.yml/badge.svg)](https://github.com/brunovhk/schedulify-web/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Angular single-page application for [Schedulify](https://github.com/brunovhk/schedulify-api), a
service scheduling API: providers, services, clients, working hours and appointments, with a
dashboard of the day ahead. A small Node backend for frontend keeps the API token out of the
browser.

<p align="center">
  <img src="docs/screenshots/appointment-new-desktop.png" alt="Booking form with a chosen time" width="420">
  <img src="docs/screenshots/provider-schedule-desktop.png" alt="A provider's weekly working hours" width="420">
</p>

Built with Angular 22 (standalone components, signals, zoneless change detection, `OnPush`
everywhere), strict TypeScript without `any`, typed reactive forms and Tailwind CSS 4.

## Contents

[Architecture](#architecture) · [Security model](#security-model) · [Features](#features) ·
[Getting started](#getting-started) · [Configuration](#configuration) · [Production](#production) ·
[Scripts](#scripts) · [Testing](#testing) · [Design system](#design-system) ·
[Dashboard data](#dashboard-data) · [Accessibility and performance](#accessibility-and-performance) ·
[Structure](#structure) · [License](#license)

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
  never appears to fall outside a provider's hours. Clients are searched on the server as you
  type; providers are listed up to the API's page size of 100.
- Status changes (confirm, complete, no-show, cancel) show their result at once and are put back
  if the API refuses them. Booking and rescheduling wait for the API, as they depend on rules and
  free times only the server knows.
- **Dashboard**: today's and tomorrow's schedule plus the number of appointments awaiting
  confirmation, active providers, active services and clients, each linking to the list it comes
  from. Every block loads on its own, so one failing request leaves the rest working and can be
  retried alone.

## Getting started

### Requirements

- Node.js 24.15 or newer (`.nvmrc` pins the major version; `engines` enforces the minimum)
- A running instance of [`schedulify-api`](https://github.com/brunovhk/schedulify-api), which
  needs Docker (it runs with MySQL and Redis)
- For the end-to-end tests only: Chromium, installed by Playwright

### 1. Start the API

```bash
git clone https://github.com/brunovhk/schedulify-api.git
cd schedulify-api
cp .env.example .env
docker compose up -d --build
docker compose exec app composer install
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --seed
```

The API listens on `http://localhost:8000` and the seed creates the demo data: 5 providers,
30 clients and about 550 appointments. See the API's README for details.

### 2. Start the application

```bash
git clone https://github.com/brunovhk/schedulify-web.git
cd schedulify-web
npm ci
npm start
```

This starts the BFF on port 4000 and the application on `http://localhost:4200`. Sign in with a
demo account:

| Role          | Email                   | Password   | Can                                                           |
| ------------- | ----------------------- | ---------- | ------------------------------------------------------------- |
| Administrator | `admin@schedulify.test` | `password` | Everything, including managing providers                      |
| Staff         | `staff@schedulify.test` | `password` | Browse everything, book and update appointments, edit clients |

The sign-in page lists these accounts, with a button that fills in the form, so a visitor can
try the application without reading this file. Set `demoAccess` to `false` in
`src/environments/environment.ts` for a deployment that should not show them.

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

### Docker

The `Dockerfile` builds the SPA and runs the BFF, which also serves it, as an unprivileged user.
It listens on `0.0.0.0:4000` inside the container.

```bash
docker build -t schedulify-web .
docker run --rm -p 127.0.0.1:4000:4000 \
  -e APP_ORIGIN=https://schedulify.example.com \
  -e API_URL=http://schedulify-api.internal \
  schedulify-web
```

`APP_ORIGIN` must match the address in the browser exactly, and `API_URL` should be reachable only
from the container network.

## Scripts

| Command                 | Description                                                    |
| ----------------------- | -------------------------------------------------------------- |
| `npm start`             | Start the BFF and the development server                       |
| `npm run build`         | Create a production build                                      |
| `npm run serve:prod`    | Serve the build and proxy the API from the BFF                 |
| `npm test`              | Run the application unit tests (Vitest, watch mode)            |
| `npm run test:coverage` | Run the unit tests once and write a coverage report            |
| `npm run test:server`   | Run the BFF tests (`node:test`)                                |
| `npm run test:e2e`      | Run the Playwright end-to-end suite (see [Testing](#testing))  |
| `npm run lint`          | Lint TypeScript and templates, with no warnings allowed        |
| `npm run typecheck`     | Type-check the application, tests, templates, BFF and e2e      |
| `npm run format`        | Format files with Prettier (`format:check` only verifies)      |
| `npm run check`         | Every gate: lint, formatting, types, unit and BFF tests, build |

`npm run check` is what must pass before a commit; the end-to-end suite is separate because it
needs the API.

## Testing

### Unit tests

`npm test` runs the application's specs with Vitest in jsdom. They cover the services and the
`withCredentials`/error interceptors, the guards, every feature page and the shared UI
components, including keyboard behaviour. `npm run test:coverage` runs them once and writes
`coverage/` (an `lcov` report plus a summary; the V8 provider `@vitest/coverage-v8` is a dev
dependency pinned to the Vitest version); its last result was **96.7 % of statements,
92.1 % of branches, 90.9 % of functions and 97.8 % of lines** over 292 tests. No threshold fails
the build: the report is there to show what is untested, not to chase a number.

### BFF tests

`npm run test:server` starts the BFF against a fake API and checks sign-in (the token only in the
cookie, never in the body), forwarding of requests, the `Origin` check on every write method,
non-canonical paths, oversized bodies, an unreachable API, sign-out and static files, including
that nothing outside the static folder can be read.

### End-to-end tests

The suite in `e2e/` drives the real application and API in three viewports (desktop 1280,
tablet 768, mobile 390): 47 scenarios, 141 runs. It signs in once per role and reuses that session, except in the sign-in specs, and covers:

- **Authentication and security**: sign-in and sign-out, a wrong password, the session cookie
  (`HttpOnly`, `SameSite=Strict`, nothing readable by the page), an expired session returning to
  the page it left, the BFF refusing writes from another origin, and what staff may not do.
- **Booking**: registering a client, booking through the client search, calendar and grouped
  times, a time taken while the form is open, starting from a client's page, rescheduling and
  cancelling.
- **Lists, working hours, dashboard and status changes**, and an axe pass (WCAG 2.1 A and AA) over
  every screen and the open menu, combobox, dialog and drawer.

Each test prepares its own data through the API, so tests do not depend on each other or on their
order.

```bash
npx playwright install chromium   # once
npm run test:e2e
```

`npm start` is launched automatically unless the application is already running. The API
repository is expected at `../schedulify-api` (set `API_DIR` to use another folder). Records are
only created with the `E2E` name prefix, and the global teardown removes them through the API
container's `php artisan tinker`; without Docker it only prints a warning. The API allows five
sign-ins a minute per email address, so avoid starting the suite again straight after another run.

### Continuous integration

GitHub Actions runs on every pull request:

- **CI** (`.github/workflows/ci.yml`, also on pushes to `main`): lint, formatting, type-check, unit
  tests with coverage, BFF tests, the production build and `npm audit` for production
  dependencies. It uses read-only permissions and cancels outdated runs.
- **E2E** (`.github/workflows/e2e.yml`, also run by hand): starts the released API (`v1.1.0`) with
  MySQL and Redis in Docker, seeds it and runs the Playwright suite. It needs no secrets because
  the API is public, and keeps the report and traces when a run fails.
- **Dependabot** proposes weekly updates for npm packages and for the actions themselves.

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

Screenshots of every screen at 390, 768 and 1280 px are in `docs/screenshots/`.

## Dashboard data

The API has no statistics endpoint and the dashboard does not need one: counts come from the
`meta.total` of one-item pages (`per_page=1`) and the schedules from the appointments list
filtered by day. That makes six small requests, made in parallel when the page opens. Two limits
of the API shape what is shown: appointments can only be filtered by a single day, so the
schedule covers today and tomorrow, and clients have no "active" flag, so the card counts all
registered clients.

## Accessibility and performance

- After navigating to another page the focus moves to its heading and the title is announced to
  screen readers; changing a filter or page number keeps the focus where it is. A "Skip to
  content" link is the first Tab stop.
- Skeletons keep the size of the content they stand in for, a list that reloads keeps its rows on
  screen, and all animation is switched off for people who prefer reduced motion.
- The end-to-end suite runs axe (WCAG 2.1 A and AA) on every screen and on the open menu,
  combobox, dialog and navigation drawer, in three viewports.
- A performance audit found no duplicate requests; every component uses `OnPush` (enforced by
  lint) and every loop has a `track` expression. Screens load only their own lazy chunk; the
  initial bundle is about 359 kB (93 kB transferred).

## Structure

```
server/                  Backend for Frontend (Node built-ins only) and its tests
src/app/core/            authentication, interceptors, guards, notifications, API data services
src/app/shared/          models, form helpers and the design system's UI (shared/ui/)
src/app/features/        lazy-loaded features: auth, dashboard, providers, services,
                         clients, appointments
src/app/layouts/         application shell and authentication layouts
e2e/                     Playwright specs, fixtures and the global setup and teardown
docs/screenshots/        screenshots of every screen in three viewports
.github/                 CI and E2E workflows, Dependabot
```

## License

Released under the [MIT License](LICENSE).
