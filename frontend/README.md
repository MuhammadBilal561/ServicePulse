# ServicePulse frontend

React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form with Zod, and Recharts.

## Run it

Needs Node.js 24.15 or newer (or 22.22.2 and later 22 versions).

| Command              | What it does                                           |
| -------------------- | ------------------------------------------------------ |
| `npm install`        | Installs the dependencies                              |
| `npm run dev:demo`   | Starts the app with demo data at http://localhost:5173 |
| `npm run dev`        | Starts the app against the real backend on port 8000   |
| `npm run build`      | Type check and production build into `dist/`           |
| `npm run build:demo` | The same with demo data, into `dist-demo/`             |

Demo account: `demo@servicepulse.test` with the password `demo-password`. It exists
only in the demo data. Changes are lost on reload.

## Settings

Copy `.env.example` to `.env.local`. The file explains each value. Everything in a
`VITE_` variable ends up in the public files, so never put a secret there.

## Demo data

The backend does not have most endpoints yet. Until it does, a mock service worker
answers the calls in [`docs/api-contract.md`](../docs/api-contract.md) from
`src/mocks`. It is off by default, left out of `npm run build`, and always shows a
yellow notice when it is on.

To switch to the real API one part at a time, list only the parts that should stay
fake. With login and services finished in the backend, for example:

```
VITE_DEMO_AREAS=monitoring,incidents,maintenance,notifications,analytics
```

Mixing has one limit: the fake parts always show the demo user's data, so their
service ids will not match the real ones.

When every endpoint exists, delete `.env.demo`, `demo-public/`, `src/layout/DemoBanner.tsx`
and the demo branch in `src/main.tsx`. Keep `src/mocks`, because the tests use it.

## Structure

| Path             | What it holds                                                             |
| ---------------- | ------------------------------------------------------------------------- |
| `src/api`        | The only code that talks to the backend: types, client, calls and queries |
| `src/auth`       | Session, protected pages, expired sessions                                |
| `src/components` | Shared controls, tables, dialogs and status badges                        |
| `src/charts`     | Recharts charts, each with a table of the same values                     |
| `src/layout`     | Sidebar, phone menu, theme, notices                                       |
| `src/pages`      | One file per screen, with its tests                                       |
| `src/mocks`      | Demo data and handlers, also used by the tests                            |
| `e2e`            | Browser tests                                                             |

## Tests

| Command                                                     | What it does                                                            |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `npm test`                                                  | Unit and screen tests                                                   |
| `npm run test:e2e`                                          | Journeys, accessibility and layout in installed Chrome, on a demo build |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Code checks                                                             |

The browser tests use another browser with `PLAYWRIGHT_CHANNEL=msedge`. Without one,
run `npx playwright install chromium` and set `PLAYWRIGHT_CHANNEL=bundled`.
