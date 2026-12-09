export const THEME_KEY = "nexusai-theme";

// Runs before the page paints, so a saved dark theme never flashes light on refresh.
export const themeScript = `try { document.documentElement.classList.toggle("dark", localStorage.getItem("${THEME_KEY}") === "dark"); } catch {}`;

export function toggleTheme(): void {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {
    // Theme switching still works when browser storage is unavailable.
  }
}
