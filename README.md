# AI customer support platform

A local multi-tenant support application built with Next.js, Express, PostgreSQL,
BullMQ, OpenAI embeddings/chat, and ChromaDB. Documents are parsed and indexed by
a separate worker. Answers cite actual uploaded content; unsupported questions
can create a support ticket with conversation history.

## Run locally

Requirements: Node.js 20.12+ (22 LTS recommended), pnpm 9.15.0, Docker Compose.

```bash
pnpm install
# Only copy these files if you do not already have local configuration:
cp -n apps/api/.env.example apps/api/.env
cp -n apps/worker/.env.example apps/worker/.env
cp -n apps/web/.env.example apps/web/.env.local
pnpm docker:up
pnpm db:generate
pnpm db:setup
pnpm --filter @ai-support/types build
pnpm --filter @ai-support/config build
pnpm dev
```

Open <http://localhost:3000> and register an organization. The administrator can
add agents/customers in **Workspace**. Each member signs in with the email and
initial password supplied by the administrator. Password reset links arrive in
MailHog during local development.

Set `OPENAI_API_KEY` in **both** API and worker `.env` files. Embeddings use
`OPENAI_EMBEDDING_MODEL` (default `text-embedding-3-small`); answers use the
workspace model (default `gpt-4o-mini`). Provider requests can incur usage charges.
Do not change the embedding model without reindexing documents.

Upload a text-based PDF, DOCX, Markdown, TXT, CSV, or public HTTP(S) URL in
**Knowledge**. Wait for **INDEXED**, then ask a question in **Chat**. Failed jobs
show the actual processing error and offer retry. Scanned PDFs require OCR before
upload. Maximum file size is 50 MB; extracted text is limited to 2 million
characters. URL imports block private/reserved addresses and pin DNS resolution.

**Tickets** supports creation, replies, staff-only notes, assignment, status
changes, and response deadlines. Customers see only their own tickets and chats.
Administrators can adjust model settings and retrieval similarity threshold.
The displayed similarity is a retrieval score, not a calibrated probability of
answer correctness. Explicit human requests always create a handoff; automatic
handoff can be disabled in workspace settings.

## Local ports

Defaults: web 3000, API 4000, PostgreSQL 5433, Redis 6379, Chroma 8000,
MailHog SMTP 1025, MailHog inbox 8025. Infrastructure binds to loopback only.

If another project uses those ports, put overrides in `docker/.env` and update
the corresponding API/worker connection settings. The current workspace uses:

```dotenv
POSTGRES_PORT=5434
REDIS_PORT=6380
MAILHOG_SMTP_PORT=1026
MAILHOG_UI_PORT=8026
```

For those overrides use database port 5434, Redis port 6380, and SMTP port 1026
in **both** app `.env` files. MailHog is then <http://localhost:8026>.
Shared local upload files live in the repository's `uploads/` directory. Set the
same absolute `UPLOAD_ROOT` for API and worker if changing this location.

```bash
pnpm docker:logs
pnpm docker:down
```

`docker:down` preserves volumes. `docker:reset` deletes all local service data.

## Verification

```bash
pnpm type-check
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Unit tests do not require provider credentials. To include PostgreSQL HTTP
integration tests and the real Chroma ingestion contract, create a **separate**
verification database and migrate it:

```bash
docker exec ai-support-postgres createdb -U ai_support ai_support_verify
DATABASE_URL='postgresql://ai_support:ai_support_dev_password@localhost:5434/ai_support_verify' \
  pnpm --filter @ai-support/api db:migrate:prod
TEST_DATABASE_URL='postgresql://ai_support:ai_support_dev_password@localhost:5434/ai_support_verify' \
  pnpm test
```

Integration tests use deterministic OpenAI responses, real PostgreSQL, and real
ChromaDB. They do not prove live OpenAI credentials, quota, or answer quality.
The integration suites are skipped without `TEST_DATABASE_URL`; CI supplies it.
Tests create their own organizations and clean up only those records.

`db:setup` deploys versioned migrations. Existing `db:push` installations are
baselined only when their schema exactly matches the initial migration; a mismatch
requires manual review and is never reset. Optional seeding requires explicit
`SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`; no default login is embedded.

## Scope

This implementation targets the local OpenAI + ChromaDB workflow. Email delivery
uses SMTP; in-app notifications are persisted and polled, including SLA alerts.
There is no token streaming, Socket.IO presence, external billing, SSO/MFA,
Pinecone, or S3 integration. Legacy production Compose templates are not a
validated deployment path. A production rollout needs deployment-specific secrets,
TLS, persistent shared storage, backups, and provider/runtime validation.
