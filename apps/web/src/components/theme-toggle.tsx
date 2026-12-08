"use client";
import { Moon, Sun } from "lucide-react";
import { toggleTheme } from "../lib/theme";

export function ThemeToggle(): React.ReactElement {
  return (
    <button type="button" onClick={toggleTheme} className="btn-ghost px-2">
      <Moon size={19} className="dark:hidden" aria-hidden="true" />
      <Sun size={19} className="hidden dark:block" aria-hidden="true" />
      <span className="sr-only dark:hidden">Switch to dark mode</span>
      <span className="sr-only hidden dark:block">Switch to light mode</span>
    </button>
  );
}
