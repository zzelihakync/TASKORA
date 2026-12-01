"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { toggleTheme: () => void };

const STORAGE_KEY = "taskora-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function readSavedTheme(): Theme | null {
  try {
    const theme = window.localStorage.getItem(STORAGE_KEY);
    return theme === "light" || theme === "dark" ? theme : null;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    const nextTheme: Theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = nextTheme;

    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // The current page still changes theme when storage is unavailable.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");

    function applyPreference() {
      const savedTheme = readSavedTheme();
      root.dataset.theme = savedTheme ?? (systemPreference.matches ? "dark" : "light");
    }

    function followSystemPreference() {
      if (readSavedTheme() === null) applyPreference();
    }

    applyPreference();
    systemPreference.addEventListener("change", followSystemPreference);

    return () => systemPreference.removeEventListener("change", followSystemPreference);
  }, []);

  const value = useMemo(() => ({ toggleTheme }), [toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
