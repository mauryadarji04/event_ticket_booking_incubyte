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
    auth/                  register, login, JWT middleware, admin guard
    events/                event repository, service (rules), routes
    bookings/              booking repository, service (rules), routes
    db.ts, config.ts, env.ts, errors.ts, validate.ts
    server.ts, seed.ts
  tests/                   auth, events, bookings, app-level tests
frontend/
  src/
    pages/                 AuthPage, EventsPage, BookingsPage
    components/            TicketCard, BookDialog, EventFormDialog, FilterBar, ...
    lib/                   api client, auth context, formatting helpers
  tests/
docs/                      screenshots and test report
prompts/                   AI chat history (see below)
```

The backend is split into repository (SQL), service (business rules) and routes (HTTP) layers, with dependencies injected through `createApp`, which is what makes the service rules easy to test with a fake clock.

## Development process

- **TDD (backend):** the history shows RED then GREEN commits for auth, events and bookings. Each `test:` commit adds tests that fail, and the following `feat:` commit makes them pass. One `refactor:` commit removes `add-seats` code that was written before its tests, so it was re-introduced test-first.
- **Frontend tests were written after the UI**, not test-first. They cover the availability rules, ticket-count validation and the booking dialog. The UI was also exercised end to end in a real browser against the live API (register, search and filters, booking rules, cancel, all admin actions).
- **Commits:** every commit was made with AI assistance and carries the AI co-author trailer.

## My AI Usage

### Tools used

- **Claude** (Anthropic), working as an agentic coding assistant (Claude Code environment, model Claude Sonnet 5.5). No other AI tools were used.

### How I used it

I gave Claude the assessment document and asked it to build the whole project exactly as the document specifies. Claude did the implementation work:

- Chose the stack (Express + SQLite on the backend, Vite + React + Tailwind on the frontend) and scaffolded both projects.
- Wrote the backend test-first: it wrote failing tests from the business rules, confirmed they failed, then implemented the code to make them pass, and committed each RED and GREEN step.
- Wrote the frontend (pages, components, API client, styling, the ticket-card design), the unit tests, the seed script and this README.
- Ran the test suites and drove the real UI in a headless browser to check each requirement, and captured the screenshots in `docs/screenshots`.
- Wrote the commit messages. Each says what Claude generated, and each carries the co-author trailer.

Things that went wrong and were corrected along the way: Claude implemented `add-seats` before its tests existed and then removed it to redo it test-first; two of its own checks failed because of wrong test data (not app bugs) and were fixed; its first draft of the commit messages claimed human review that had not happened, and was rewritten to describe what actually occurred.

### Reflection

<!-- Maurya: replace or rewrite this in your own words before submitting. This is a draft based on what happened in the session. -->

AI made it practical to build the entire stack, tests and documentation in one sitting, and the TDD loop worked well with it: writing the failing tests first gave a precise specification to implement against and caught mistakes immediately (for example, the `add-seats` code written ahead of its tests). The main risk is that generated code can look right without being understood, so I treat the test suite, the browser walkthrough and reading the code as the checks, and I am prepared to explain the design decisions listed above (transactional seat handling, price snapshot, the delete guard, the 401 policy) in the interview.

## Prompts

The full AI chat history for this project is in [`prompts/`](prompts/).
