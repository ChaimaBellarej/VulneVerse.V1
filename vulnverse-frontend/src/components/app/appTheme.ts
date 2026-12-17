import { useEffect, useState } from "react";

/** Light or dark palette of the private area (the landing page keeps its own). Remembered in this browser. */
export type AppTheme = "dark" | "light";

const THEME_KEY = "vulnverse:app-theme";

const readTheme = (): AppTheme => {
  try {
    return window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};

/**
 * Applies the private-area palette to <body> while the shell is mounted (body.app-theme, data-app-theme),
 * so that Radix portals (menus, dialogs) follow it too. Removed when leaving the private area.
 */
export const useAppTheme = () => {
  const [theme, setTheme] = useState<AppTheme>(readTheme);

  useEffect(() => {
    document.body.classList.add("app-theme");
    return () => {
      document.body.classList.remove("app-theme");
      delete document.body.dataset.appTheme;
    };
  }, []);

  useEffect(() => {
    document.body.dataset.appTheme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Storage unavailable (private mode): the choice lasts for this visit only.
    }
  }, [theme]);

  return [theme, setTheme] as const;
};
