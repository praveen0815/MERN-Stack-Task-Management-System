# MERN-Stack-Task-Management-System

## Server authentication

Configure `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters,
`JWT_EXPIRES_IN_SECONDS`, and `CLIENT_ORIGIN` in `server/.env` (see
`server/.env.example`). Authentication tokens are issued in the HttpOnly
`taskflow_token` cookie.

The server exposes:

- `POST /api/v1/auth/register` with `{ "name", "email", "password" }`
- `POST /api/v1/auth/login` with `{ "email", "password" }`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me` (requires the authentication cookie)

Successful requests return `{ "success": true, "data": ... }`; errors return
`{ "success": false, "error": { "code", "message" } }`. Run the API from
`server/` and the client from `client/`.

## Task API

All task endpoints require the `taskflow_token` authentication cookie. The task
owner is taken from the verified JWT; do not send an owner ID in a request.
Task responses contain `id`, `title`, `description`, `status`, `priority`,
`dueDate`, `createdAt`, and `updatedAt`.

Allowed statuses are `todo`, `in-progress`, and `completed`. Allowed
priorities are `low`, `medium`, and `high`. A missing status defaults to
`todo`, a missing priority defaults to `medium`, and a missing due date is
returned as `null`. Due dates use the `YYYY-MM-DD` format.

### Create a task

`POST /api/v1/tasks`

```json
{
  "title": "Complete MERN assessment",
  "description": "Implement TaskFlow task management",
  "status": "todo",
  "priority": "high",
  "dueDate": "2026-12-20"
}
```

Returns `201 Created`:

```json
{
  "success": true,
  "data": {
    "task": {
      "id": "64b64c7f5f1d2c0012345678",
      "title": "Complete MERN assessment",
      "description": "Implement TaskFlow task management",
      "status": "todo",
      "priority": "high",
      "dueDate": "2026-12-20",
      "createdAt": "2026-12-14T00:00:00.000Z",
      "updatedAt": "2026-12-14T00:00:00.000Z"
    }
  }
}
```

### List tasks

`GET /api/v1/tasks`

Supported query parameters:

| Parameter | Behavior |
|---|---|
| `page` | Positive integer; defaults to `1`. |
| `limit` | Positive integer; defaults to `10` and is capped at `100`. |
| `status` | Filter by `todo`, `in-progress`, or `completed`. |
| `priority` | Filter by `low`, `medium`, or `high`. |
| `search` | Search task title and description keywords. |
| `sortBy` | `createdAt` or `dueDate`; defaults to `createdAt`. |
| `order` | `asc` or `desc`; defaults to `desc` (newest first). |

Example:

`GET /api/v1/tasks?page=1&limit=10&status=todo&priority=high&search=assessment&sortBy=createdAt&order=desc`

Returns `200 OK`:

```json
{
  "success": true,
  "data": {
    "tasks": [],
    "pagination": {
      "totalRecords": 0,
      "totalPages": 0,
      "currentPage": 1,
      "pageSize": 10
    }
  }
}
```

### Retrieve, update, and delete a task

- `GET /api/v1/tasks/:id` retrieves one task owned by the authenticated user.
- `PATCH /api/v1/tasks/:id` updates only supplied `title`, `description`,
  `status`, `priority`, or `dueDate` fields. Unsupported fields, including
  owner identifiers, are rejected.
- `DELETE /api/v1/tasks/:id` deletes one task owned by the authenticated user
  and returns `200 OK` with
  `{ "success": true, "data": { "message": "Task deleted successfully" } }`.

Example update:

```json
{ "status": "completed", "dueDate": null }
```

Malformed IDs and invalid request or query values return `400`; unauthenticated
requests return `401`; missing tasks and tasks owned by another user both
return the same `404` response. Error responses use
`{ "success": false, "error": { "code": "...", "message": "..." } }`.