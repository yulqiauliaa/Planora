# Planora API Contract

The API uses JSON under `/api`. Successful single-resource responses use `{ "data": ... }`; list responses use `{ "data": [], "meta": { "page": 1, "limit": 20, "total": 0 } }`. Errors use `{ "error": { "code": "...", "message": "..." } }`.

## Authentication

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/health` | Public | API health check |
| POST | `/api/auth/register` | Public | Create an account and return an access token |
| POST | `/api/auth/login` | Public | Authenticate with email and password |
| GET | `/api/auth/me` | Authenticated | Return the current profile |
| POST | `/api/auth/logout` | Authenticated | End the client session |

Public registration always creates a `TEAM_MEMBER`; clients cannot choose or assign themselves the `PROJECT_MANAGER` role. Create manager accounts through the backend seed command. Passwords are bcrypt-hashed, and responses never include hashes. Access tokens are JWTs valid for 60 minutes and must be sent as `Authorization: Bearer <token>`. Logout clears the client token; an issued JWT remains valid until expiry.

## Projects and members

| Method | Path | Access |
|---|---|---|
| GET | `/api/projects` | Project members |
| POST | `/api/projects` | Project Manager |
| GET | `/api/projects/:projectId` | Project members |
| PATCH | `/api/projects/:projectId` | Project Manager who is a member |
| DELETE | `/api/projects/:projectId` | Project Manager who is a member; archives the project |
| GET | `/api/projects/:projectId/members` | Project members |
| GET | `/api/projects/:projectId/member-candidates?search=...` | Project Manager who is a member |
| POST | `/api/projects/:projectId/members` | Project Manager who is a member |
| DELETE | `/api/projects/:projectId/members/:userId` | Project Manager who is a member |

The project creator is automatically added as a member. Removing a member who owns active tasks returns `409 Conflict`. Project deletion is a soft archive; related tasks, comments, and status history are retained.

## Tasks, comments, and progress

| Method | Path | Access |
|---|---|---|
| GET, POST | `/api/projects/:projectId/tasks` | Members can read; Project Manager members can create |
| GET | `/api/tasks/:taskId` | Members of the task's project |
| PATCH, DELETE | `/api/tasks/:taskId` | Project Manager members; delete archives |
| PATCH | `/api/tasks/:taskId/status` | Project Manager members or the assigned member |
| GET, POST | `/api/projects/:projectId/comments` | Project members |
| PATCH, DELETE | `/api/projects/:projectId/comments/:commentId` | Comment author |
| GET, POST | `/api/tasks/:taskId/comments` | Members of the task's project |
| PATCH, DELETE | `/api/tasks/:taskId/comments/:commentId` | Comment author |
| GET | `/api/projects/:projectId/task-status-history` | Project members |
| GET | `/api/projects/:projectId/progress` | Project members |
| GET | `/api/dashboard` | Authenticated users |

Task statuses are `TODO`, `IN_PROGRESS`, and `DONE`; priorities are `LOW`, `MEDIUM`, and `HIGH`. Status changes are limited to `TODO → IN_PROGRESS`, `IN_PROGRESS → TODO or DONE`, and `DONE → IN_PROGRESS`. Each accepted transition and its status-history entry are written atomically. Task assignees must be members of the same project.

All project-scoped reads and writes verify membership on the server. Inaccessible project resources return `404`; authenticated users who can access a resource but lack permission for an action receive `403`.

## Local setup

From `backend`, copy `.env.example` to `.env`, set `DATABASE_URL` to match the local PostgreSQL credentials, use a private `JWT_SECRET` of at least 32 characters, and set a manager seed password. Start PostgreSQL, then apply the migration and create a manager account:

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

From `frontend`, run `npm run dev`. Vite proxies `/api` requests to `http://localhost:4000`.
