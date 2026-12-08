import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { useAuthStore } from "../src/lib/store";
const user = {
  id: "user",
  email: "user@example.test",
  firstName: "Alex",
  lastName: "Test",
  role: "ADMIN",
  organizationId: "org",
};
beforeEach(() => {
  useAuthStore.setState({ user: null, ready: false });
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  vi.stubGlobal("localStorage", {
    getItem: () => "expired",
    setItem: vi.fn(),
    removeItem: vi.fn(),
  });
});
afterEach(() => vi.unstubAllGlobals());
it("coalesces concurrent session restoration so a rotating refresh token is consumed once", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ data: { user, tokens: { accessToken: "renewed" } } }));
  vi.stubGlobal("fetch", fetch);
  await Promise.all([useAuthStore.getState().restore(), useAuthStore.getState().restore()]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState().user?.id).toBe("user");
  expect(useAuthStore.getState().ready).toBe(true);
});
it("settles into the signed-out state when both session requests fail", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  await useAuthStore.getState().restore();
  expect(useAuthStore.getState().ready).toBe(true);
  expect(useAuthStore.getState().user).toBeNull();
});
