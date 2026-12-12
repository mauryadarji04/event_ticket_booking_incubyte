# Test report

Generated 2026-12-12 by running both suites (`npm test` in `backend/` and `frontend/`).

| Suite | Result |
| --- | --- |
| Backend (Vitest + Supertest, real SQLite engine, in-memory DB per test) | **77 passed (77)** |
| Frontend (Vitest + Testing Library) | **27 passed (27)** |

Backend coverage: statements 98.85%, branches 96.73%, functions 100%, lines 99.06%.

The backend was built test-first (see the RED/GREEN commits in `git log`). The frontend tests were written after the UI, and the full user journey was also checked manually in a browser against the live API.

## Backend

```
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > books tickets, stores a full record and reduces seats 360ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > allows booking exactly the remaining seats, leaving the event sold out 279ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects zero tickets with 400 and leaves seats unchanged 300ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects negative tickets with 400 and leaves seats unchanged 342ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects fractional tickets with 400 and leaves seats unchanged 343ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects a string tickets with 400 and leaves seats unchanged 338ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects null tickets with 400 and leaves seats unchanged 353ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects a missing tickets field with 400 338ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects more tickets than seats available and leaves seats unchanged 344ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > rejects booking an event whose date has passed 338ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > returns 404 for an unknown event 342ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > requires authentication 339ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/book > keeps the price at the time of booking when the event price later changes 354ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > lets an admin add seats 354ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > lets a sold-out event be booked again after seats are added 362ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > forbids a normal user 340ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > rejects invalid seats value 0 with 400 344ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > rejects invalid seats value -5 with 400 352ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > rejects invalid seats value 2.5 with 400 361ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > rejects invalid seats value 10 with 400 363ms
 ✓ tests/bookings.test.ts > POST /api/events/:id/add-seats > returns 404 for an unknown event 355ms
 ✓ tests/bookings.test.ts > GET /api/bookings/me > lists only the caller's bookings, newest first, with event details 530ms
 ✓ tests/bookings.test.ts > GET /api/bookings/me > flags confirmed future bookings as cancellable 337ms
 ✓ tests/bookings.test.ts > GET /api/bookings/me > returns an empty list when the user has no bookings 346ms
 ✓ tests/bookings.test.ts > POST /api/bookings/:id/cancel > cancels the booking and returns its tickets to the seats available 352ms
 ✓ tests/bookings.test.ts > POST /api/bookings/:id/cancel > cannot be cancelled twice, and seats are not returned twice 359ms
 ✓ tests/bookings.test.ts > POST /api/bookings/:id/cancel > only lets the user who made the booking cancel it (even an admin cannot) 519ms
 ✓ tests/bookings.test.ts > POST /api/bookings/:id/cancel > cannot cancel once the event has started 343ms
 ✓ tests/bookings.test.ts > POST /api/bookings/:id/cancel > returns 404 for an unknown booking 329ms
 ✓ tests/bookings.test.ts > DELETE /api/events/:id with bookings > refuses to delete an event that still has confirmed bookings 324ms
 ✓ tests/bookings.test.ts > DELETE /api/events/:id with bookings > allows deleting once every booking is cancelled 334ms
 ✓ tests/events.test.ts > POST /api/events > lets an admin create an event 241ms
 ✓ tests/events.test.ts > POST /api/events > forbids a normal user (403) 176ms
 ✓ tests/events.test.ts > POST /api/events > rejects a duplicate event code with 409, ignoring case 139ms
 ✓ tests/events.test.ts > POST /api/events > rejects missing name with 400 136ms
 ✓ tests/events.test.ts > POST /api/events > rejects missing code with 400 139ms
 ✓ tests/events.test.ts > POST /api/events > rejects negative price with 400 136ms
 ✓ tests/events.test.ts > POST /api/events > rejects fractional seats with 400 157ms
 ✓ tests/events.test.ts > POST /api/events > rejects negative seats with 400 173ms
 ✓ tests/events.test.ts > POST /api/events > rejects invalid date with 400 156ms
 ✓ tests/events.test.ts > GET /api/events > lists upcoming events soonest first and hides past ones 310ms
 ✓ tests/events.test.ts > GET /api/events/search > searches by name (partial, case-insensitive) 351ms
 ✓ tests/events.test.ts > GET /api/events/search > searches by venue (partial) 350ms
 ✓ tests/events.test.ts > GET /api/events/search > filters by category 344ms
 ✓ tests/events.test.ts > GET /api/events/search > filters by date range (inclusive) 351ms
 ✓ tests/events.test.ts > GET /api/events/search > filters by price range (inclusive) 359ms
 ✓ tests/events.test.ts > GET /api/events/search > combines filters with AND 351ms
 ✓ tests/events.test.ts > GET /api/events/search > returns all upcoming events when no filters are given 348ms
 ✓ tests/events.test.ts > GET /api/events/search > rejects an invalid filter value with 400 347ms
 ✓ tests/events.test.ts > PUT /api/events/:id > lets an admin update event details 174ms
 ✓ tests/events.test.ts > PUT /api/events/:id > forbids a normal user 339ms
 ✓ tests/events.test.ts > PUT /api/events/:id > rejects changing the code to one used by another event (409) 188ms
 ✓ tests/events.test.ts > PUT /api/events/:id > allows keeping the event's own code 187ms
 ✓ tests/events.test.ts > PUT /api/events/:id > returns 404 for an unknown event 180ms
 ✓ tests/events.test.ts > PUT /api/events/:id > rejects invalid values with 400 175ms
 ✓ tests/events.test.ts > DELETE /api/events/:id > lets an admin delete an event 180ms
 ✓ tests/events.test.ts > DELETE /api/events/:id > forbids a normal user 357ms
 ✓ tests/events.test.ts > DELETE /api/events/:id > returns 404 for an unknown event 178ms
 ✓ tests/app.test.ts > app-level behaviour > exposes an unauthenticated health check 34ms
 ✓ tests/app.test.ts > app-level behaviour > returns a JSON 404 for unknown routes 196ms
 ✓ tests/app.test.ts > app-level behaviour > returns 400 for a malformed JSON body 4ms
 ✓ tests/app.test.ts > app-level behaviour > treats a non-numeric event id as not found 172ms
 ✓ tests/app.test.ts > app-level behaviour > rejects an invalid date filter in search 177ms
 ✓ tests/app.test.ts > app-level behaviour > treats % and _ in search text literally 179ms
 ✓ tests/auth.test.ts > POST /api/auth/register > registers a new user and never returns the password 124ms
 ✓ tests/auth.test.ts > POST /api/auth/register > stores the password hashed, not in plain text 70ms
 ✓ tests/auth.test.ts > POST /api/auth/register > gives the admin role to configured admin emails 68ms
 ✓ tests/auth.test.ts > POST /api/auth/register > rejects a duplicate email with 409 (case-insensitive) 71ms
 ✓ tests/auth.test.ts > POST /api/auth/register > rejects missing name with 400 3ms
 ✓ tests/auth.test.ts > POST /api/auth/register > rejects invalid email with 400 2ms
 ✓ tests/auth.test.ts > POST /api/auth/register > rejects short password with 400 3ms
 ✓ tests/auth.test.ts > POST /api/auth/login > returns a JWT and the user for valid credentials 140ms
 ✓ tests/auth.test.ts > POST /api/auth/login > rejects a wrong password with 401 154ms
 ✓ tests/auth.test.ts > POST /api/auth/login > rejects an unknown email with the same 401 4ms
 ✓ tests/auth.test.ts > POST /api/auth/login > rejects malformed input with 400 3ms
 ✓ tests/auth.test.ts > authentication middleware > blocks protected routes without a token (401) 3ms
 ✓ tests/auth.test.ts > authentication middleware > blocks protected routes with an invalid token (401) 3ms
 Test Files  4 passed (4)
      Tests  77 passed (77)
   Duration  20.32s (tests 96%, import 3%)
```

### Backend coverage

```
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   98.85 |    96.73 |     100 |   99.06 |                   
 src               |   95.91 |    81.81 |     100 |      95 |                   
  app.ts           |   91.66 |       75 |     100 |      90 | 45-46             
  validate.ts      |     100 |       75 |     100 |     100 | 9                 
 src/bookings      |   98.27 |    95.45 |     100 |     100 |                   
  ...ng.service.ts |   96.96 |       95 |     100 |     100 | 32                
-------------------|---------|----------|---------|---------|-------------------
=============================== Coverage summary ===============================
Statements   : 98.85% ( 259/262 )
Branches     : 96.73% ( 89/92 )
Functions    : 100% ( 83/83 )
Lines        : 99.06% ( 212/214 )
================================================================================
```

## Frontend

```
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects "" 1ms
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects "0" 0ms
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects "-1" 0ms
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects "1.5" 0ms
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects "abc" 0ms
 ✓ tests/BookDialog.test.tsx > validateTickets > rejects more tickets than seats left 0ms
 ✓ tests/BookDialog.test.tsx > validateTickets > accepts a valid count, including exactly the seats left 0ms
 ✓ tests/BookDialog.test.tsx > <BookDialog /> > shows the running total as the ticket count changes 95ms
 ✓ tests/BookDialog.test.tsx > <BookDialog /> > blocks confirmation for too many tickets and never calls the API 37ms
 ✓ tests/BookDialog.test.tsx > <BookDialog /> > submits the chosen count and reports success 36ms
 ✓ tests/BookDialog.test.tsx > <BookDialog /> > shows the server error when booking fails 17ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > shows details and an enabled Book button for a bookable event 65ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > disables the Book button when the event is sold out 5ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > disables the Book button when the event has already started 4ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > flags low availability but still allows booking 4ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > calls onBook with the event when clicked 28ms
 ✓ tests/TicketCard.test.tsx > <TicketCard /> > hides admin controls from normal users and shows them to admins 9ms
 ✓ tests/format.test.ts > availability > is "started" once the event time has been reached 1ms
 ✓ tests/format.test.ts > availability > is "sold-out" with no seats left 0ms
 ✓ tests/format.test.ts > availability > is "low" at 10 seats or fewer and "available" above that 0ms
 ✓ tests/format.test.ts > availability > treats a started, sold-out event as started 0ms
 ✓ tests/format.test.ts > hasStarted > compares against the supplied clock 0ms
 ✓ tests/format.test.ts > formatPrice > formats USD with two decimals 1ms
 ✓ tests/format.test.ts > datetime-local conversion > round-trips an ISO string 0ms
 ✓ tests/format.test.ts > filters > detects whether any filter is set 0ms
 ✓ tests/format.test.ts > filters > builds a query string with only the filters that are set 1ms
 ✓ tests/format.test.ts > filters > turns date-only filters into an inclusive start-of-day and end-of-day range 0ms
 Test Files  3 passed (3)
      Tests  27 passed (27)
   Duration  2.16s (environment 63%, tests 17%, import 9%, setup 9%, transform 2%, worker 1%)
```
