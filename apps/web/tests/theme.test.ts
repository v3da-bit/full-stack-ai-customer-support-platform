import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";
import { THEME_KEY, themeScript, toggleTheme } from "../src/lib/theme";

afterEach(() => vi.unstubAllGlobals());
it("applies saved dark mode before hydration and defaults to light", () => {
  for (const saved of ["dark", "light", null, "invalid"]) {
    const toggle = vi.fn();
    runInNewContext(themeScript, {
      document: { documentElement: { classList: { toggle } } },
      localStorage: { getItem: () => saved },
    });
    expect(toggle).toHaveBeenCalledWith("dark", saved === "dark");
  }
});
it("persists both theme choices", () => {
  const toggle = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
  const setItem = vi.fn();
  vi.stubGlobal("document", { documentElement: { classList: { toggle } } });
  vi.stubGlobal("localStorage", { setItem });
  toggleTheme();
  toggleTheme();
  expect(setItem.mock.calls).toEqual([
    [THEME_KEY, "dark"],
    [THEME_KEY, "light"],
  ]);
});
it("keeps initialization and switching usable when storage is blocked", () => {
  const toggle = vi.fn().mockReturnValue(true);
  const storage = {
    getItem: () => {
      throw new Error("Blocked");
    },
    setItem: () => {
      throw new Error("Blocked");
    },
  };
  const document = { documentElement: { classList: { toggle } } };
  expect(() => runInNewContext(themeScript, { document, localStorage: storage })).not.toThrow();
  vi.stubGlobal("document", document);
  vi.stubGlobal("localStorage", storage);
  expect(toggleTheme).not.toThrow();
  expect(toggle).toHaveBeenCalledWith("dark");
});
