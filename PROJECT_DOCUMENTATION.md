# Project implementation

See [README.md](README.md) for setup, supported scope, and verification commands.
The previous “Production-Ready” label described planned features and was not
supported by the implementation. This repository now implements the local
OpenAI + ChromaDB application; production deployment is a separate acceptance step.

## Implemented paths

- Registration creates an organization and admin atomically. Login issues a
  short-lived access token and a rotating, database-backed refresh session.
  Logout and password reset revoke sessions. Refresh cookies are HTTP-only.
- Admins add and enable/disable workspace users. Customer chat and ticket access
  is scoped to both organization and owner. Internal ticket notes are staff-only.
- Uploads store actual files and enqueue jobs. Workers extract PDF/DOCX/text/URL
  content, chunk it, request OpenAI embeddings, upsert tenant-specific Chroma
  records, and persist chunks. Indexing status reflects actual job results.
- Chat retrieves vectors, rechecks tenant ownership in PostgreSQL, includes
  excerpts and recent history in the model request, validates source citations,
  and creates a single handoff ticket when needed. Provider failures are explicit.
- Tickets support assignment to active same-tenant staff, replies, internal notes,
  state changes, and SLA deadlines. A scheduled worker persists overdue alerts.
- SMTP jobs send messages; notification jobs persist idempotent notifications.
- The frontend provides actual empty/error/loading states, session restoration,
  conversation history, uploads and retry, tickets, members, settings, and notifications.

## API

All application routes are under `/api/v1`.

| Area          | Routes                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Auth          | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`; `GET /auth/me`                |
| Chat          | `GET /chats`, `GET /chats/:id`, `POST /chats/send`                                                                           |
| Knowledge     | `GET /documents`, `GET /documents/:id`, `POST /documents/upload`, `POST /documents/:id/retry`, `DELETE /documents/:id`       |
| Tickets       | `GET/POST /tickets`, `GET /tickets/:id`, `POST /tickets/:id/reply`, `PATCH /tickets/:id/assign`, `PATCH /tickets/:id/status` |
| Workspace     | `GET/POST /workspace/members`, `PATCH /workspace/members/:id`, `GET /workspace/agents`, `GET/PUT /workspace/settings`        |
| Notifications | `GET /workspace/notifications`, `PATCH /workspace/notifications/:id`                                                         |

`GET /health` checks PostgreSQL, Redis, and Chroma and returns HTTP 503 when a
required dependency is unavailable. It does not certify OpenAI or worker readiness.

## Verification boundaries

Unit tests cover input validation, chunking, parsing state transitions, SSRF
protection, email delivery behavior, notification scoping, and browser API session
renewal. Integration tests exercise real HTTP endpoints and PostgreSQL for tenant
isolation, customer ownership, handoff, grounded-answer assembly, upload handling,
refresh rotation, logout, and password reset. A separate contract test uses real
Chroma with deterministic test embeddings. Live OpenAI behavior requires a real key.
