import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchApi } from "../src/lib/api";
const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  storage.set("access_token", "old-token");
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());
it("refreshes an expired session and retries the original request", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("{}", { status: 401 }))
    .mockResolvedValueOnce(Response.json({ data: { tokens: { accessToken: "new-token" } } }))
    .mockResolvedValueOnce(Response.json({ data: ["ticket"] }));
  vi.stubGlobal("fetch", fetch);
  expect(await fetchApi("/tickets")).toEqual({ data: ["ticket"] });
  expect(fetch.mock.calls[1][0]).toContain("/auth/refresh");
  expect(fetch.mock.calls[2][1].headers.get("Authorization")).toBe("Bearer new-token");
});
it("does not override multipart content type and reports server failures", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(
      Response.json({ error: { message: "Queue unavailable" } }, { status: 503 }),
    );
  vi.stubGlobal("fetch", fetch);
  await fetchApi("/documents/upload", { method: "POST", body: new FormData() });
  expect(fetch.mock.calls[0][1].headers.has("Content-Type")).toBe(false);
  await expect(fetchApi("/documents")).rejects.toThrow("Queue unavailable");
});
it("clears an expired session when refresh fails instead of fabricating data", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(Response.json({ error: { message: "Session expired" } }, { status: 401 })),
  );
  await expect(fetchApi("/tickets")).rejects.toThrow("Session expired");
  expect(storage.has("access_token")).toBe(false);
});
