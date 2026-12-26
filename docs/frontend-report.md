# Frontend report

## Status

Every planned screen is built and tested **on demo data**. The backend has only two
endpoints so far, `GET /health` and `GET /health/db`. The frontend uses the second one for real, to show
whether the backend is online. Everything else waits for the endpoints in the
[API contract](api-contract.md), which is a proposal until the backend developer agrees to it.

The frontend has not been run against the real FastAPI backend, because the computer it
was built on has neither Docker nor Python. Normal mode was tested with a small
stand-in that gives the same replies: health checks work, everything else is a 404.

## What was built

| Area | Included |
|---|---|
| Foundation | Routing, sidebar, phone menu, light and dark theme, loading, error and empty states |
| Accounts | Login, registration, protected pages, sign out, expired sessions |
| Dashboard | Service counts, open incidents, availability, response times, recent checks |
| Services | Groups, list with filters, create, edit, deactivate, reactivate, details with trends |
| Monitoring | Interval, timeout and on/off settings, check history with filters and pages |
| Incidents | List, details, timeline, checks during the incident |
| Analytics | Availability, response time, results, failures, incidents, comparison of services |
| Maintenance | Schedule, edit and cancel windows; their results are marked apart from failures |
| Notifications | Email and webhook channels, rules, log |

## Tests

| Check | Result |
|---|---|
| Unit and screen tests (`npm test`) | 110 passed |
| Browser tests in Chrome (`npm run test:e2e`) | 42 passed |
| Type check, lint, production build | Passed |

The browser tests cover four user journeys, automated accessibility checks (axe, WCAG 2.1 AA) on
15 addresses in both themes, and layout at 320, 768, 1024 and 1440 pixels. Automated
checks find only part of all accessibility problems. No test with a screen reader was done.

## What the backend needs to add

All paths start with `/api/v1`. Shapes and rules are in the contract.

1. **Accounts:** `/auth/register`, `/auth/login`, `/auth/me`. Everything else needs these first.
2. **Services:** `/service-groups`, `/targets`, `/services`
3. **Monitoring:** `/services/{id}/monitor-config`, `/checks`
4. **Incidents:** `/incidents`
5. **Maintenance:** `/maintenance-windows`
6. **Notifications:** `/notification-channels`, `/notification-rules`, `/notification-logs`.
   Webhook delivery needs the
   [SSRF protection in the contract](api-contract.md#required-before-webhook-delivery-ssrf-protection) first.
7. **Analytics:** `/analytics/summary`, `/timeseries`, `/services`, `/incidents`

Each finished part can be switched from demo to real data by itself. The
[frontend README](../frontend/README.md#demo-data) explains how.

## Approved incident rules

- An incident opens after three failed checks in a row and resolves after two successful ones.
- Maintenance checks are neutral: they neither add to nor reset the failures or successes in a row.

## Decisions to confirm

- The login token is kept in `sessionStorage`. HttpOnly cookies would be safer.
- The backend needs CORS if the frontend is served from another origin.
- Availability leaves out checks made during maintenance.
- The list of approved targets has no table yet.

## Known limits

- Users can't delete anything, only deactivate it, because the database restricts deletes.
- Incidents can't be opened or resolved by hand, because the database has no such event.
- There is no password reset, profile page or admin area. They were not in the brief.
- Pages refresh every 60 seconds. There are no live updates.
- The frontend is not part of `docker-compose.yml` yet.
