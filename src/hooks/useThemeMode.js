"use client";

import { useCallback, useEffect, useState } from "react";

function readTheme() {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? false : true;
}

function applyTheme(isDark) {
  const theme = isDark ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try {
    localStorage.setItem("partylens_dark_mode", JSON.stringify(isDark));
  } catch {}
  document.cookie = `partylens_theme=${theme}; path=/; max-age=31536000; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent("partylens:theme-change", { detail: { isDark } }));
}

export function useThemeMode() {
  const [darkMode, setDarkModeState] = useState(true);

  useEffect(() => {
    setDarkModeState(readTheme());
    const sync = (event) => setDarkModeState(Boolean(event.detail?.isDark));
    window.addEventListener("partylens:theme-change", sync);
    return () => window.removeEventListener("partylens:theme-change", sync);
  }, []);

  const setDarkMode = useCallback((value) => {
    const next = typeof value === "function" ? value(readTheme()) : Boolean(value);
    applyTheme(next);
    setDarkModeState(next);
  }, []);

  return [darkMode, setDarkMode];
}
