"use client";

import { useSyncExternalStore } from "react";

function subscribe(update) {
  window.addEventListener("partylens:theme-change", update);
  return () => window.removeEventListener("partylens:theme-change", update);
}

const readTheme = () => document.documentElement.dataset.theme !== "light";

function setDarkMode(value) {
  const dark = typeof value === "function" ? value(readTheme()) : value;
  window.dispatchEvent(new CustomEvent("partylens:set-theme", { detail: dark ? "dark" : "light" }));
}

export function useThemeMode() {
  return [useSyncExternalStore(subscribe, readTheme, () => true), setDarkMode];
}
