# ServicePulse

Database-driven website and API monitoring and incident analytics platform.
University Advanced Database Management Systems (ADBMS) Lab project.

| Folder | What it holds |
|---|---|
| [`backend/`](backend) | FastAPI, SQLAlchemy models and Alembic migrations for PostgreSQL |
| [`frontend/`](frontend/README.md) | React app for the dashboard, services, incidents and analytics |
| [`docs/`](docs) | [API contract](docs/api-contract.md) and [frontend report](docs/frontend-report.md) |

## Run it

Backend and database, with Docker:

```
docker compose up --build
```

Frontend, with Node.js 24.15 or newer (or 22.22.2 and later 22 versions):

```
cd frontend
npm install
npm run dev:demo
```

The backend only has health checks so far, so `dev:demo` shows the frontend with
labelled demo data. Use `npm run dev` to work against the real backend.
