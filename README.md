# Schedulify Web

Angular single-page application for the Schedulify service scheduling API.

## Requirements

- Node.js 24.15 or newer
- A running instance of `schedulify-api` (default: `http://localhost:8000`)

The API URL is set in `src/environments/`.

## Getting started

```bash
npm ci
npm start
```

The app is served at `http://localhost:4200`.

## Scripts

| Command             | Description                                     |
| ------------------- | ----------------------------------------------- |
| `npm start`         | Start the development server                    |
| `npm run build`     | Create a production build                       |
| `npm test`          | Run unit tests (Vitest)                         |
| `npm run lint`      | Lint TypeScript and templates                   |
| `npm run typecheck` | Type-check application, tests and templates     |
| `npm run format`    | Format files with Prettier                      |
| `npm run check`     | Run every quality gate required before a commit |

## Structure

- `src/app/core/` – authentication, interceptors, guards and API configuration
- `src/app/shared/` – reusable UI components, pipes, directives and models
- `src/app/features/` – lazy-loaded domain features
- `src/app/layouts/` – application layouts
