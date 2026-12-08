import { afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Navigation } from "../src/components/navigation";

const state = vi.hoisted(() => ({
  user: null as null | { firstName: string; lastName: string; email: string; role: string },
  ready: false,
  restore: vi.fn(),
  logout: vi.fn(),
}));
vi.mock("../src/lib/store", () => ({ useAuthStore: () => state }));
vi.mock("next/navigation", () => ({ usePathname: () => "/knowledge" }));
vi.mock("next/link", () => ({ default: "a" }));
afterEach(() => {
  state.user = null;
  state.ready = false;
});
it("shows a pending session instead of sign-in during hard-refresh restoration", () => {
  const html = renderToStaticMarkup(createElement(Navigation));
  expect(html).toContain("Restoring your session");
  expect(html).not.toContain("Sign in to your workspace");
  expect(html).not.toContain("Let&#x27;s get started");
  expect(html).toContain("Knowledge base");
  expect(html).not.toContain("Account recovery");
});
it("shows sign-in once restoration confirms the user is signed out", () => {
  state.ready = true;
  const html = renderToStaticMarkup(createElement(Navigation));
  expect(html).toContain("Sign in to your workspace");
  expect(html).not.toContain("Restoring your session");
});
it("shows the account and role navigation once the session is restored", () => {
  state.ready = true;
  state.user = { firstName: "Jane", lastName: "Doe", email: "jane@example.test", role: "ADMIN" };
  const html = renderToStaticMarkup(createElement(Navigation));
  expect(html).toContain("Jane Doe");
  expect(html).toContain("Workspace settings");
  expect(html).not.toContain("Sign in to your workspace");
  expect(html).not.toContain("Restoring your session");
});
