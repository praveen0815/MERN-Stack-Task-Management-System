# MERN Stack Task Management System

A full-stack task management application built using the **MERN stack (MongoDB, Express.js, React.js, and Node.js)**. It provides secure user authentication, task creation and management, status tracking, priority management, search, filtering, and pagination through a RESTful API.

## Overview

TaskFlow is designed to help users organize, manage, and track their daily tasks through a simple and intuitive interface. Each authenticated user can independently manage their tasks with secure, user-specific access control.

## Features

### Authentication & Security
- User registration and login.
- JWT-based authentication.
- Secure HttpOnly cookie-based token storage.
- Protected API endpoints.
- User-specific task ownership.
- Secure logout functionality.

### Task Management
- Create, retrieve, update, and delete tasks.
- Manage task descriptions and due dates.
- Track task completion status.
- Assign task priorities.
- Automatically maintain creation and update timestamps.

### Task Organization
- Filter tasks by status and priority.
- Search tasks by title and description.
- Sort tasks by creation date or due date.
- Ascending and descending sorting.
- Server-side pagination.
- Configurable page size with a maximum limit.

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| Authentication | JSON Web Tokens (JWT) |
| Security | HttpOnly Cookies |
| API Architecture | RESTful APIs |
| Version Control | Git, GitHub |

## Project Structure

```text
MERN-Stack-Task-Management-System/
│
├── client/
│   ├── public/
│   ├── src/
│   └── package.json
│
├── server/
│   ├── src/
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

## Application Architecture

```text
             USER
               |
               v
        REACT FRONTEND
               |
               | HTTP Requests
               | HttpOnly Cookie
               v
        EXPRESS REST API
               |
               v
       AUTHENTICATION MIDDLEWARE
               |
               v
        JWT VERIFICATION
               |
               v
        TASK CONTROLLERS
               |
               v
         TASK SERVICES
               |
               v
       MONGODB DATABASE
```

## Getting Started

### Prerequisites

Make sure the following tools are installed:

- Node.js
- npm
- MongoDB (local installation or MongoDB Atlas)
- Git

### Authentication APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user |
| POST | `/auth/login` | Authenticate a user |
| POST | `/auth/logout` | Logout the current user |
| GET | `/auth/me` | Retrieve authenticated user |

### Task APIs

All task endpoints require a valid authentication cookie.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/tasks` | Create a task |
| GET | `/tasks` | Retrieve all user tasks |
| GET | `/tasks/:id` | Retrieve a specific task |
| PATCH | `/tasks/:id` | Update a task |
| DELETE | `/tasks/:id` | Delete a task |

### Task Properties

| Property | Description | Allowed Values |
|---|---|---|
| `title` | Task title | String |
| `description` | Task details | String |
| `status` | Current task status | todo, in-progress, completed |
| `priority` | Task priority | low, medium, high |
| `dueDate` | Task deadline | YYYY-MM-DD or null |
| `createdAt` | Creation timestamp | ISO 8601 |
| `updatedAt` | Last update timestamp | ISO 8601 |

**Default values:**
- Status: `todo`
- Priority: `medium`
- Due date: `null`

### Task Filtering & Pagination

The task listing endpoint supports the following query parameters:

| Parameter | Description | Default |
|---|---|---|
| `page` | Current page number | 1 |
| `limit` | Number of records per page | 10 |
| `status` | Filter by task status | All |
| `priority` | Filter by priority | All |
| `search` | Search title and description | None |
| `sortBy` | Sort by createdAt or dueDate | createdAt |
| `order` | Sorting direction | desc |

**Example Request:**

```http
GET /api/v1/tasks?page=1&limit=10&status=todo&priority=high&search=assessment&sortBy=createdAt&order=desc
```

### API Response Format

Successful response:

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

Error response:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```
## Author

**Praveenkumar R.**

```

**Built with MongoDB, Express.js, React.js, and Node.js.**
