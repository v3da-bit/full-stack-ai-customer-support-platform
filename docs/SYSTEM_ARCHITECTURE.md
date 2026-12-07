# System Architecture & Technical Specifications

## 1. High-Level Flow Diagram

```
[ Customer App / Web Frontend ]
              │
              │ HTTP / REST API (JWT Bearer)
              ▼
    [ Express API Gateway ]
              │
   ┌──────────┼─────────────────────┐
   ▼          ▼                     ▼
[Auth Service] [Knowledge Ingest]  [RAG & Chat Service]
   │          │                     │
   ▼          ▼                     ▼
[Prisma DB] [BullMQ Queue]   [Chroma Vector Search]
 (PostgreSQL) │                     │
              ▼                     ▼
        [Worker Daemon]    [Confidence Evaluator]
              │                     │
              │             < Threshold 0.70?
              │             ├─ YES ──> [Auto Create Ticket & Notify Agent]
              │             └─ NO ───> [Stream AI Answer with Source Citations]
```

## 2. RAG & Agent Handoff Pipeline

1. **Document Ingestion**:
   - Files uploaded via `/api/v1/documents/upload` are validated, parsed, and chunked with token overlap (1000 tokens per chunk, 200 token overlap).
   - Chunks are sent to ChromaDB / Pinecone to build vector embeddings.

2. **Query Processing**:
   - Customer query enters `/api/v1/chats/send`.
   - Similarity search queries ChromaDB vector index for top-k matching document chunks.
   - If similarity score >= `confidenceThreshold` (default `0.70`), AI generates grounded answer with citations.
   - If similarity score < `confidenceThreshold` or user query requests human intervention, system automatically creates a support ticket (`TicketStatus.OPEN`) and notifies human support agents.

3. **Human Handoff & Escalation**:
   - Human agents view ticket queue via `/api/v1/tickets`.
   - Agent assigns ticket, reviews full chat conversation context, posts internal notes or replies, and closes ticket upon resolution.

---

## 3. Environment Variables Reference

| Variable             | Description                          | Default Dev Value                                                              |
| :------------------- | :----------------------------------- | :----------------------------------------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL connection string         | `postgresql://ai_support:ai_support_dev_password@localhost:5433/ai_support_db` |
| `REDIS_URL`          | Redis cache & queue URL              | `redis://:redis_dev_password@localhost:6379`                                   |
| `JWT_ACCESS_SECRET`  | Secret for short-lived access tokens | `dev-access-secret-key-min-32-chars-long-ok`                                   |
| `JWT_REFRESH_SECRET` | Secret for long-lived refresh tokens | `dev-refresh-secret-key-min-32-chars-long-ok`                                  |
| `CORS_ORIGIN`        | Whitelisted cross-origin domains     | `http://localhost:3000` (auto-allows local LAN IPs in dev)                     |
