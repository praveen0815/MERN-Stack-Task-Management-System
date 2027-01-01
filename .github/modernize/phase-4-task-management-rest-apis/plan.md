# Phase 4 Implementation Plan: Task Management REST APIs

**Project**: MERN-Stack-Task-Management-System  
**Scope**: Authenticated task REST APIs, mocked-database tests, and API documentation

## Technical Context and Prerequisite Findings

- The application has independent `server/` and `client/` npm packages, uses ES
  modules, and has no repository-root `package.json`.
- The server uses Express 5, Mongoose, MongoDB, and Node's built-in
  `node:test` runner. The existing error middleware provides the common
  `{ success: false, error: { code, message } }` response shape.
- `server/src/middleware/auth.middleware.js` verifies HS256 JWTs, requires a
  non-empty subject, and attaches `Object.freeze({ userId: payload.sub })` as
  `request.auth`. Reuse this middleware; every task route must require it.
- There is no Task model under `server/src/models`. Creating the Task model is
  the blocking foundation for all task endpoints.
- The existing API is mounted in `server/src/app.js`; routes belong under
  `server/src/routes/`. The `server/src/modules/tasks/` feature directory
  already exists and is the appropriate home for task handlers.
- Existing server tests use `node:test`, native `fetch`, an ephemeral app
  listener, and model-method mocks. The app factory can be tested without
  importing the database-startup entry point.
- The workspace already has uncommitted changes, including a modified README
  and untracked application files. Preserve them; implementation must not
  stage or commit files and must make only the intended Phase 4 changes.

## Goal and Scope

Deliver the Phase 4 task API contract while keeping task data private to its
authenticated owner. Add mocked-database coverage and document the new
endpoints without removing or rewriting the existing authentication
documentation.

### In scope

- `POST /api/v1/tasks`
- `GET /api/v1/tasks`
- `GET /api/v1/tasks/:id`
- `PATCH /api/v1/tasks/:id`
- `DELETE /api/v1/tasks/:id`
- Task persistence model, input and query validation, consistent responses,
  endpoint tests using mocked model operations, and README examples.

### Explicitly out of scope

- Frontend task screens, dashboard work, or other Phase 5 features.
- New dependencies unless implementation establishes a concrete need.
- A repository-root `package.json`.
- Connecting the API tests to any MongoDB instance, especially production.
- Running implementation or changing application, test, package-manifest, or
  README files during this planning phase.

## API Contract and Behavior

All task routes require `requireAuthentication`. The request body must never
choose task ownership: create derives the owner only from
`request.auth.userId`, and all reads, updates, and deletes include that same
authenticated owner in the database selector.

| Endpoint | Planned behavior |
|---|---|
| `POST /api/v1/tasks` | Validate the allowed task fields, set owner from the authenticated identity, create the task, and return `201` with `{ success: true, data: { task } }`. |
| `GET /api/v1/tasks` | Return only the caller's tasks, with pagination, status/priority filters, keyword search over title and description, and sorting by `createdAt` or `dueDate`. Default ordering is newest first. |
| `GET /api/v1/tasks/:id` | Validate the identifier and return only a task owned by the caller. |
| `PATCH /api/v1/tasks/:id` | Validate the identifier and an explicit update-field allowlist; update only a task owned by the caller. Reject unknown fields and mass assignment, including an owner field. |
| `DELETE /api/v1/tasks/:id` | Validate the identifier and delete only a task owned by the caller. |

Collection responses should include page, limit, total count, and total pages
alongside the task list. Use consistent success/error envelopes compatible
with the existing API. Invalid identifiers and invalid request data return a
client error. A missing task and a task belonging to another user return the
same not-found response to avoid disclosing another user's records.

### Validation strategy

- Require a JSON object and reject unsupported body properties rather than
  silently accepting them.
- Validate title as non-empty text; validate description as text when supplied.
  Avoid introducing undocumented arbitrary length limits.
- Validate supplied status against exactly `todo`, `in-progress`, and
  `completed`; validate supplied priority against exactly `low`, `medium`, and
  `high`.
- Validate a supplied due date as a valid date value; preserve its documented
  API representation consistently on reads and writes.
- Validate `page` as a positive integer and `limit` as a positive integer
  capped at 100. Use page 1 and limit 10 when omitted.
- Validate the optional status, priority, search, sort key, and sort direction
  query values. Search title and description; allow sorting by `createdAt` or
  `dueDate`, with descending/newest-first as the default.
- Validate `:id` as a MongoDB ObjectId before any database operation.
- For PATCH, accept only `title`, `description`, `status`, `priority`, and
  `dueDate`; validate each supplied value and reject all other keys, including
  owner/user identifiers.

### Ownership enforcement

- Route-level authentication must run before every task handler.
- Creation uses `request.auth.userId`; do not accept or trust an owner ID from
  body, query, or URL input.
- The collection query and any associated count query must both be scoped to
  `request.auth.userId`.
- Single-task lookup, update, and delete selectors must include both the task
  identifier and `request.auth.userId`. Never fetch an unscoped record and
  check ownership afterward.
- Tests must prove that a second user's task cannot be read, changed, or
  deleted, and that unauthorized requests cannot reach task data operations.

## Test and Verification Strategy

Add comprehensive HTTP-level tests under `server/tests/` using the existing
`node:test` conventions, an ephemeral listener, and mocked Task model
operations. Do not start `server/src/server.js`, call `connectToDatabase`, or
connect to production MongoDB from these tests.

Cover successful creation and authenticated ownership assignment; rejection
of missing/invalid title, description, enums, dates, unknown fields, and
request-supplied owner; unauthenticated access to every endpoint; owner-scoped
listing and counts; pagination including the 100-item cap; each list filter,
keyword search, sort choice and default ordering; valid and invalid ObjectIds;
same not-found behavior for absent and foreign-owned records; valid updates,
field validation and mass-assignment rejection; owner-scoped deletion; and
consistent response/error envelopes. Assert the selectors passed to mocked
model operations include the authenticated owner.

Planned verification after implementation:

- From `server/`: `npm test`
- From `client/`: `npm run build`
- From the repository root: `git diff --check`

The client has no test script; its build is the available client verification.
Run the server tests against mocks only. Do not add dependencies or connect to
MongoDB as part of verification.

## Documentation

Update the existing README by adding task API request/response examples and
documenting pagination, the maximum limit, filters, keyword search, and sort
parameters. Preserve the existing authentication configuration, cookie
behavior, endpoints, and response-shape documentation. Because README is
already modified in the workspace, inspect and preserve its current changes
when the future implementation is approved.

## High-Level Work Sequence

The task model is the blocking foundation. Implement collection endpoints,
then item operations, followed by mocked endpoint tests and documentation.
The detailed task requirements and dependencies are in
`.metadata/tasks.json`.

## Execution Readiness

**Status**: Blocked — awaiting explicit human approval to begin implementation.

The technical scope and security constraints are planned. No implementation
task is authorized until the user approves this plan. Keep all existing
uncommitted files intact, do not stage or commit, and do not start Phase 5
work.
