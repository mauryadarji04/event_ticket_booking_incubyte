# Boxoffice: Event Ticket Booking System

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A full-stack event ticket booking app built for the Incubyte TDD kata. Users register, browse upcoming events with pagination and sorting, search and filter them, book tickets, join a waitlist on sold-out events, download QR e-tickets, and cancel bookings. Admins add, edit and delete events, add seats (auto-promoting waitlisted users), and monitor sales on an analytics dashboard.

| | |
| --- | --- |
| **Backend** | Node.js, TypeScript, Express 5, SQLite (`better-sqlite3`), JWT auth, Zod validation |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| **Tests** | Vitest, Supertest (API), Testing Library (UI) |

![Events dashboard](docs/screenshots/03-events.png)

## Screenshots

| Log in | Book tickets | My bookings |
| --- | --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Book dialog](docs/screenshots/05-book-dialog.png) | ![My bookings](docs/screenshots/06-my-bookings.png) |

| Search and filter | Admin view | Mobile |
| --- | --- | --- |
| ![Filters](docs/screenshots/04-filters.png) | ![Admin](docs/screenshots/08-admin-events.png) | ![Mobile](docs/screenshots/09-mobile.png) |

More: [register](docs/screenshots/02-register.png), [cancel confirmation](docs/screenshots/07-cancel-confirm.png), [duplicate event code error](docs/screenshots/10-admin-add-event-error.png).

## Features

**Everyone:** register and log in (JWT validated via `/api/auth/me` on load), toggle light/dark mode, browse paginated & sorted upcoming events as ticket-style cards, search by name, venue, category, date range and price range, book tickets, join the waitlist on sold-out events (auto-promoted FIFO when bookings cancel or seats are added), view and download QR-code e-tickets, and cancel bookings.

**Book button rules:** offers *Join waitlist* when no seats remain, and is disabled and labelled *Event started* once the start time has passed.

**Admins only:** add, edit and delete events, add seats to an event (triggering FIFO waitlist promotion), and view the sales dashboard (revenue, tickets sold, and occupancy percentage per event).

**API docs & security:** interactive Swagger/OpenAPI docs at `/api/docs`, `helmet` security headers, and rate-limiting on `/api/auth/login` and `/api/auth/register`.

## Getting started

Requirements: Node.js 22 or newer and npm (the backend database driver requires Node 22+).

### 1. Backend (http://localhost:4000)

```bash
cd backend
npm install
cp .env.example .env        # optional: the defaults work for local development
npm run seed                # creates demo accounts and 8 events in data/events.db
npm run dev                 # or: npm start
```

Environment variables (all optional locally):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `DB_PATH` | `data/events.db` | SQLite database file (persisted on disk) |
| `JWT_SECRET` | dev-only value | **Set this to a long random string in any real deployment** |
| `ADMIN_EMAILS` | `admin@example.com` | Comma-separated emails that get the admin role when they register |
| `CORS_ORIGIN` | unset (permissive) | Comma-separated allowed origins when frontend is hosted separately |

The env vars are read from the process environment. With `.env.example` as a reference, export them or prefix the command, e.g. `JWT_SECRET=... npm start`.

### 2. Frontend (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:4000`. To point it elsewhere: `VITE_API_TARGET=http://host:port npm run dev`. For production builds targeting a separately hosted backend, set `VITE_API_URL=https://your-api-host`.

### 3. One-command Docker stack

```bash
docker compose up --build
```

Runs the backend on `http://localhost:4000` (with a persistent `sqlite_data` volume at `/data/events.db`) and the frontend on `http://localhost:5173`.

### 4. Live deployment

- **Backend (Render):** Use [`render.yaml`](render.yaml) to deploy the Express API with a persistent disk mounted at `/var/data` (`DB_PATH=/var/data/events.db`), auto-generated `JWT_SECRET`, and `CORS_ORIGIN` set to your frontend URL.
- **Frontend (Vercel / Netlify):** Deploy `frontend/` with [`frontend/vercel.json`](frontend/vercel.json) or [`frontend/netlify.toml`](frontend/netlify.toml) and set `VITE_API_URL` to your deployed backend URL.

### Demo accounts (created by `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `admin12345` |
| User | `user@example.com` | `user12345` |

Anyone can also register. Registering with an email listed in `ADMIN_EMAILS` creates an admin.

### Running the tests

```bash
cd backend  && npm test              # API + concurrency tests (npm run test:coverage adds a coverage report)
cd frontend && npm test              # UI component & helper tests
cd e2e      && npm install && npm test   # Playwright end-to-end tests against live backend + frontend
```

The full results are in [docs/test-report.md](docs/test-report.md). Backend coverage is about 99% of lines.

## API

All routes are under `/api`. Everything except `/auth/*` and `/health` needs `Authorization: Bearer <token>`. Errors are JSON: `{ "error": "message" }`.

| Method and path | Access | Description |
| --- | --- | --- |
| `POST /auth/register` | public | `{ name, email, password }` (password at least 8 characters) |
| `POST /auth/login` | public | `{ email, password }` returns `{ token, user }` |
| `GET /auth/me` | user | Validate token and return `{ user }` |
| `GET /docs` | public | Swagger / OpenAPI interactive documentation |
| `POST /events` | admin | Add an event |
| `GET /events` | user | Upcoming events (paginated & sortable via `page`, `limit`, `sortBy`, `sortDir`) |
| `GET /events/search` | user | Query: `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `page`, `limit`, `sortBy`, `sortDir` |
| `PUT /events/:id` | admin | Update any event fields |
| `DELETE /events/:id` | admin | Delete an event |
| `POST /events/:id/book` | user | `{ "tickets": 2 }` |
| `POST /events/:id/waitlist` | user | Join waitlist for a sold-out event `{ "tickets": 2 }` |
| `POST /events/:id/add-seats` | admin | `{ "seats": 50 }` (auto-promotes waitlisted bookings FIFO) |
| `GET /bookings/me` | user | The caller's bookings, newest first, with event details and `cancellable` flag |
| `POST /bookings/:id/cancel` | owner | Cancel a booking (auto-promotes waitlisted bookings FIFO) |
| `GET /admin/dashboard` | admin | Per-event revenue, tickets sold, remaining seats, and occupancy percentage |

An event has: `id`, `code` (unique), `name`, `venue`, `category`, `dateTime`, `price`, `seatsAvailable`.

### Business rules and where they are enforced

| Rule | Behaviour |
| --- | --- |
| Unique event code | Creating or updating to an existing code (case-insensitive) returns **409** with a clear message |
| Ticket count | Must be a whole number of at least 1 and no more than the seats available, otherwise **400**; seats are left unchanged |
| No past events | Booking an event whose start time has been reached returns **400** |
| Booking record | Stores user, event, tickets, total price (price at booking time x tickets), booking time and status `confirmed` or `cancelled` |
| Cancellation | Only the booking's owner (an admin cannot cancel someone else's), only before the event starts; returns the tickets to the seats; a second cancel returns **409** |

Design decisions worth knowing:

- **No overselling.** Seats are taken with a guarded `UPDATE ... WHERE seats_available >= ?` inside a transaction, so seats can never go negative even with concurrent requests.
- **Price snapshot.** Changing an event's price later does not change existing bookings.
- **Deleting events.** An event with confirmed bookings cannot be deleted (409); cancel the bookings first. This avoids silently erasing customers' bookings.
- **Same 401 for unknown email and wrong password**, so accounts cannot be enumerated. Passwords are hashed with bcrypt.
- **Dates** are stored as UTC ISO strings, so ordering and range filters are correct.
- **The database is a SQLite file on disk.** Only the automated tests use an in-memory SQLite database, so each test starts clean.

## Project structure

```
backend/
  src/
    app.ts                 composition root (wires repositories -> services -> routes)
    auth/                  register, login, /me, JWT middleware, admin guard
    events/                event repository, service (rules), routes
    bookings/              booking repository, service (waitlist, dashboard), routes
    db.ts, config.ts, clock.ts, env.ts, errors.ts, openapi.ts, validate.ts
    server.ts, seed.ts
  tests/                   auth, events, bookings, concurrency, app-level tests
frontend/
  src/
    pages/                 AuthPage, EventsPage, BookingsPage, AdminDashboardPage
    components/            TicketCard, BookDialog, WaitlistDialog, TicketQrDialog, EventFormDialog, FilterBar, ...
    lib/                   api client, auth context, theme helper, formatting helpers
  tests/
e2e/                       Playwright end-to-end test suite
docs/                      screenshots and test report
prompts/                   AI workflow and prompt breakdown (see below)
```

The backend is split into repository (SQL), service (business rules) and routes (HTTP) layers, with dependencies injected through `createApp`, which is what makes the service rules easy to test with a fake clock.

## Development process

- **TDD (backend):** the history shows RED then GREEN commits for auth, events and bookings. Each `test:` commit adds tests that fail, and the following `feat:` commit makes them pass. One `refactor:` commit removes `add-seats` code that was written before its tests, so it was re-introduced test-first.
- **Frontend tests were written after the UI**, not test-first. They cover the availability rules, ticket-count validation and the booking dialog. The UI was also exercised end to end in a real browser against the live API (register, search and filters, booking rules, cancel, all admin actions).
- **Commits:** every commit was made with AI assistance and carries the AI co-author trailer.

## My AI Usage

### Tools used

- **ChatGPT** (OpenAI): Used for brainstorming ideas, planning components to add, drafting brief component descriptions, and breaking down requirements.
- **Gemini** (Google): Used to verify ChatGPT's architecture and component plan, catch edge cases, and implement/test the extended features, refactors, E2E suite, Docker, CI, and deployment configs.
- **Claude Code** (Anthropic, Claude Sonnet 5.5): Used component-by-component using the breakdown from ChatGPT to implement the core backend with TDD, the React frontend, unit tests, seed script, and screenshots.

### How I used them

1. **Brainstorming with ChatGPT:** I started by discussing the assessment requirements with ChatGPT to brainstorm features, decide which components to build, write brief descriptions for each component, and organize a clear component-wise requirement list.
2. **Verification with Gemini:** I verified ChatGPT's recommendations and component breakdown with Gemini to confirm the database schema, concurrency guard, API contracts, and edge cases before coding (and later used Gemini to finish and verify the additional product, DevOps, and refactoring tasks).
3. **Component-wise build with Claude Code:** I passed the verified component-wise plan and assessment requirements to Claude Code, which implemented the core modules step-by-step:
   - Scaffolded the Express + SQLite backend and Vite + React + Tailwind frontend.
   - Wrote the backend test-first (RED then GREEN commits for auth, events, and bookings).
   - Built the initial UI pages, ticket-card design, unit tests, seed script, and screenshots in `docs/screenshots`.
   - Wrote commit messages with the AI co-author trailer.

Things that went wrong and were corrected along the way: Claude implemented `add-seats` before its tests existed and then removed it to redo it test-first; two early checks failed because of wrong test data (not app bugs) and were fixed; the first draft of commit messages claimed human review that had not happened and was rewritten; and incomplete working-tree edits on pagination/waitlist were completed, refactored, and verified end-to-end with Gemini.

### Reflection

Combining ChatGPT for upfront ideation and component breakdown, Gemini for verification and final hardening, and Claude Code for component-wise TDD implementation kept the build structured and fast. Writing failing tests first gave a precise specification to implement against and caught mistakes immediately (such as `add-seats` written ahead of its tests). Because generated code can look right without being understood, I rely on the automated API, concurrency, UI, and Playwright E2E test suites plus reading the code to verify every design decision (transactional seat guarding, price snapshots, delete protection, FIFO waitlist promotion, and the 401 policy).

## Prompts

The AI workflow and prompt breakdown for this project are documented in [`prompts/README.md`](prompts/README.md).
