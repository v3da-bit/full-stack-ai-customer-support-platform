// Backend directory structure — will be filled in subsequent phases
// src/
// config/ ✅ env.ts, logger.ts, database.ts, redis.ts
// controllers/ 📦 Phase 2 — request handlers (thin, delegate to services)
// routes/ 📦 Phase 2 — Express route definitions
// services/ 📦 Phase 2 — Business logic
// repositories/ 📦 Phase 5 — Database access layer (Prisma wrappers)
// middleware/ ✅ error.ts, notFound.ts, requestId.ts
// utils/ ✅ errors.ts
// agents/ 📦 Phase 8 — LangGraph agent definitions
// graphs/ 📦 Phase 8 — LangGraph workflow graphs
// rag/ 📦 Phase 7 — RAG pipeline (chunking, embedding, retrieval)
// prompts/ 📦 Phase 8 — LangChain prompt templates
// tools/ 📦 Phase 8 — LangChain tools for agents
// validators/ 📦 Phase 2 — Request body validators
// types/ 📦 Phase 2 — Backend-specific type extensions
// events/ 📦 Phase 12 — Socket.IO event handlers
