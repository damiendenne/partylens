"use client";

import { useCallback, useEffect, useState } from "react";

function readTheme() {
  if (typeof window === "undefined") return true;
  try {
    const preference = localStorage.getItem("partylens_theme_preference");
    if (preference === "dark") return true;
    if (preference === "light") return false;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
}

function applyTheme(isDark, savePreference = true) {
  const theme = isDark ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (savePreference) {
    try { localStorage.setItem("partylens_theme_preference", theme); } catch {}
  }
  window.dispatchEvent(new CustomEvent("partylens:theme-change", { detail: { isDark } }));
}

export function useThemeMode() {
  const [darkMode, setDarkModeState] = useState(true);

  useEffect(() => {
    setDarkModeState(readTheme());
    const sync = (event) => setDarkModeState(Boolean(event.detail?.isDark));
    window.addEventListener("partylens:theme-change", sync);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const syncSystemPreference = (event) => {
      let hasManualPreference = false;
      try { hasManualPreference = Boolean(localStorage.getItem("partylens_theme_preference")); } catch {}
      if (!hasManualPreference) {
        applyTheme(event.matches, false);
        setDarkModeState(event.matches);
      }
    };
    media?.addEventListener?.("change", syncSystemPreference);
    return () => {
      window.removeEventListener("partylens:theme-change", sync);
      media?.removeEventListener?.("change", syncSystemPreference);
    };
  }, []);

  const setDarkMode = useCallback((value) => {
    const next = typeof value === "function" ? value(readTheme()) : Boolean(value);
    applyTheme(next);
    setDarkModeState(next);
  }, []);

  return [darkMode, setDarkMode];
}
