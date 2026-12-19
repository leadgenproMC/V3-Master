"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";

type ThemePreference = "system" | "light" | "dark";

interface ThemeContextType {
  themePreference: ThemePreference;
  getEffectiveTheme: () => "light" | "dark";
  setThemePreference: (preference: ThemePreference) => void;
}

const ThemeContext =
  createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  initialPreference,
}: {
  children: React.ReactNode;
  initialPreference: ThemePreference;
}) {
  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>(initialPreference);

  const getEffectiveTheme = useCallback((): "light" | "dark" => {
    if (themePreference === "system") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return themePreference;
  }, [themePreference]);

  useEffect(() => {
    const theme = getEffectiveTheme();
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);

    const mediaQuery = window.matchMedia(
      "(prefers-color-scheme: dark)",
    );

    const handler = () => {
      const nextTheme = getEffectiveTheme();
      document.documentElement.classList.remove("light", "dark");
      document.documentElement.classList.add(nextTheme);
    };

    mediaQuery.addEventListener("change", handler);

    return () => {
      mediaQuery.removeEventListener("change", handler);
    };
  }, [themePreference, getEffectiveTheme]);

  function setThemePreference(pref: ThemePreference) {
    setThemePreferenceState(pref);
  }

  return (
    <ThemeContext.Provider
      value={{
        themePreference,
        getEffectiveTheme,
        setThemePreference,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
