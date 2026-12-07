import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
const mocks = vi.hoisted(() => ({
  add: vi.fn().mockResolvedValue({}),
  retrieve: vi.fn().mockResolvedValue([]),
  openai: vi.fn(),
  deleteVectors: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../src/config/queues.js", () => ({
  documentQueue: { add: mocks.add, getJob: vi.fn().mockResolvedValue(null) },
  emailQueue: { add: mocks.add },
  notificationQueue: { add: mocks.add },
}));
vi.mock("@ai-support/config/knowledge", () => ({
  retrieve: mocks.retrieve,
  openai: mocks.openai,
  deleteVectors: mocks.deleteVectors,
}));
// Set TEST_DATABASE_URL to a separate migrated database. Never reset a developer database.
const enabled = !!process.env.TEST_DATABASE_URL;
describe.skipIf(!enabled)("HTTP workflows with real PostgreSQL", () => {
  let server: Server;
  let base: string;
  let prisma: typeof import("../src/config/database.js").prisma;
  const organizations: string[] = [];
  const password = "Test-password-123";
  let admin: any;
  let other: any;
  let customer: any;
  let peer: any;
  let ticketId: string;
  const email = (): string => `verify-${randomUUID()}@example.test`;
  async function call(
    path: string,
    options: { method?: string; token?: string; body?: unknown; cookie?: string } = {},
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.cookie ? { Cookie: options.cookie } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    return {
      status: response.status,
      body: (await response.json()) as any,
      cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.NODE_ENV = "test";
    process.env.AUTH_RATE_LIMIT_MAX = "1000";
    process.env.RATE_LIMIT_MAX_REQUESTS = "1000";
    const db = await import("../src/config/database.js");
    prisma = db.prisma;
    const { createApp } = await import("../src/app.js");
    server = createServer(createApp());
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No server address");
    base = `http://127.0.0.1:${address.port}`;
    for (const name of ["A", "B"]) {
      const response = await call("/auth/register", {
        method: "POST",
        body: {
          email: email(),
          password,
          firstName: name,
          lastName: "Admin",
          organizationName: `Verify ${name}`,
          role: "SUPER_ADMIN",
        },
      });
      expect(response.status).toBe(201);
      expect(response.body.data.user.role).toBe("ADMIN");
      organizations.push(response.body.data.user.organizationId);
      if (name === "A") admin = response;
      else other = response;
    }
    for (const name of ["customer", "peer"]) {
      const memberEmail = email();
      const response = await call("/workspace/members", {
        method: "POST",
        token: admin.body.data.tokens.accessToken,
        body: { email: memberEmail, password, firstName: name, lastName: "User", role: "CUSTOMER" },
      });
      expect(response.status).toBe(201);
      const login = await call("/auth/login", {
        method: "POST",
        body: { email: memberEmail, password },
      });
      expect(login.status).toBe(200);
      if (name === "customer") customer = login;
      else peer = login;
    }
  }, 30000);
  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prisma) {
      await prisma.organization.deleteMany({ where: { id: { in: organizations } } });
      await prisma.$disconnect();
    }
    const { redis } = await import("../src/config/redis.js");
    redis.disconnect();
  });
  it("restricts tickets to their customer and tenant; hides internal notes", async () => {
    const created = await call("/tickets", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { title: "Need assistance", description: "A reproducible test issue" },
    });
    expect(created.status).toBe(201);
    ticketId = created.body.data.id;
    for (const actor of [other, peer])
      expect(
        (await call(`/tickets/${ticketId}`, { token: actor.body.data.tokens.accessToken })).status,
      ).toBe(404);
    expect(
      (
        await call(`/tickets/${ticketId}/reply`, {
          method: "POST",
          token: customer.body.data.tokens.accessToken,
          body: { content: "secret", isInternal: true },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call(`/tickets/${ticketId}/reply`, {
          method: "POST",
          token: admin.body.data.tokens.accessToken,
          body: { content: "Staff only", isInternal: true },
        })
      ).status,
    ).toBe(201);
    const detail = await call(`/tickets/${ticketId}`, {
      token: customer.body.data.tokens.accessToken,
    });
    expect(detail.body.data.messages).toHaveLength(0);
    expect(
      (
        await call(`/tickets/${ticketId}/assign`, {
          method: "PATCH",
          token: admin.body.data.tokens.accessToken,
          body: { agentId: other.body.data.user.id },
        })
      ).status,
    ).toBe(400);
    expect(
      (await call("/tickets?status=INVALID", { token: admin.body.data.tokens.accessToken })).status,
    ).toBe(400);
  });
  it("creates one handoff with conversation context and enforces chat ownership", async () => {
    const first = await call("/chats/send", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { message: "Please connect me to a human" },
    });
    expect(first.status).toBe(200);
    expect(first.body.data.ticket.description).toContain("Please connect me to a human");
    const chatId = first.body.data.chatId;
    const next = await call("/chats/send", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { chatId, message: "I still need an agent" },
    });
    expect(next.body.data.ticket.id).toBe(first.body.data.ticket.id);
    expect(
      (await call(`/chats/${chatId}`, { token: peer.body.data.tokens.accessToken })).status,
    ).toBe(404);
    expect(
      (
        await call("/chats/send", {
          method: "POST",
          token: peer.body.data.tokens.accessToken,
          body: { chatId, message: "Read private chat" },
        })
      ).status,
    ).toBe(404);
  });
  it("grounds answers in actual tenant chunks, sends history, and rejects foreign retrieval", async () => {
    const doc = await prisma.document.create({
      data: {
        organizationId: organizations[0],
        title: "Returns policy",
        type: "TXT",
        fileKey: "test",
        fileSize: 10,
        mimeType: "text/plain",
        status: "INDEXED",
        chunks: {
          create: {
            content: "Returns are accepted within 30 days.",
            chunkIndex: 0,
            tokenCount: 10,
            vectorId: "verify-vector",
          },
        },
      },
      include: { chunks: true },
    });
    mocks.retrieve.mockResolvedValue([{ vectorId: "verify-vector", score: 0.95 }]);
    mocks.openai.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: "Returns are accepted within 30 days.",
              supported: true,
              citations: [doc.chunks[0].id],
            }),
          },
        },
      ],
    });
    const reply = await call("/chats/send", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { message: "What is the return window?" },
    });
    expect(reply.body.data.isEscalated).toBe(false);
    expect(reply.body.data.sources[0].documentId).toBe(doc.id);
    expect(JSON.stringify(mocks.openai.mock.calls.at(-1))).toContain(
      "Returns are accepted within 30 days.",
    );
    await call("/chats/send", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { chatId: reply.body.data.chatId, message: "Does that include weekends?" },
    });
    expect(JSON.stringify(mocks.openai.mock.calls.at(-1))).toContain("What is the return window?");
    const foreign = await call("/chats/send", {
      method: "POST",
      token: other.body.data.tokens.accessToken,
      body: { message: "Return window?" },
    });
    expect(foreign.body.data.sources).toEqual([]);
    expect(foreign.body.data.isEscalated).toBe(true);
    mocks.retrieve.mockRejectedValueOnce(new Error("Provider unavailable"));
    const unavailable = await call("/chats/send", {
      method: "POST",
      token: customer.body.data.tokens.accessToken,
      body: { message: "Another question" },
    });
    expect(unavailable.body.data.providerUnavailable).toBe(true);
    expect(unavailable.body.data.confidence).toBe(0);
  });
  it("rejects metadata-only uploads and enforces document permissions", async () => {
    expect(
      (
        await call("/documents/upload", {
          method: "POST",
          token: admin.body.data.tokens.accessToken,
          body: { title: "fake.pdf" },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call("/documents/upload", {
          method: "POST",
          token: customer.body.data.tokens.accessToken,
          body: { url: "https://example.com" },
        })
      ).status,
    ).toBe(403);
    const form = new FormData();
    form.set("file", new Blob(["Real support instructions"]), "instructions.txt");
    const response = await fetch(`${base}/api/v1/documents/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${admin.body.data.tokens.accessToken}` },
      body: form,
    });
    expect(response.status).toBe(202);
    const result = (await response.json()) as any;
    expect(result.data.status).toBe("PENDING");
    expect(result.data.chunkCount).toBe(0);
    expect(mocks.add).toHaveBeenCalled();
    expect(
      (
        await call(`/documents/${result.data.id}`, {
          method: "DELETE",
          token: other.body.data.tokens.accessToken,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await call(`/documents/${result.data.id}`, {
          method: "DELETE",
          token: admin.body.data.tokens.accessToken,
        })
      ).status,
    ).toBe(200);
  });
  it("rotates refresh tokens once and revokes sessions on logout", async () => {
    const refreshed = await call("/auth/refresh", { method: "POST", cookie: customer.cookie });
    expect(refreshed.status).toBe(200);
    expect((await call("/auth/refresh", { method: "POST", cookie: customer.cookie })).status).toBe(
      401,
    );
    expect((await call("/auth/me", { token: customer.body.data.tokens.accessToken })).status).toBe(
      401,
    );
    await call("/auth/logout", { method: "POST", cookie: refreshed.cookie });
    expect((await call("/auth/me", { token: refreshed.body.data.tokens.accessToken })).status).toBe(
      401,
    );
  });
  it("uses one-time password reset tokens and revokes existing sessions", async () => {
    await call("/auth/forgot-password", {
      method: "POST",
      body: { email: peer.body.data.user.email },
    });
    const args = mocks.add.mock.calls.findLast((call) => call[0] === "password-reset");
    const token = new URL(args?.[1].context.link).searchParams.get("token");
    expect(token).toBeTruthy();
    expect(
      (
        await call("/auth/reset-password", {
          method: "POST",
          body: { token, password: "Changed-password-456" },
        })
      ).status,
    ).toBe(200);
    expect(
      (await call("/auth/reset-password", { method: "POST", body: { token, password } })).status,
    ).toBe(400);
    expect((await call("/auth/me", { token: peer.body.data.tokens.accessToken })).status).toBe(401);
    expect(
      (
        await call("/auth/login", {
          method: "POST",
          body: { email: peer.body.data.user.email, password: "Changed-password-456" },
        })
      ).status,
    ).toBe(200);
  });
});
