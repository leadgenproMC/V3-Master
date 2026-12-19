"use client";

import { useEffect, useState } from "react";

import { ThemeProvider } from "@/core/theme/theme-context";

interface ThemeInitializerProps {
  children: React.ReactNode;
}

export default function ThemeInitializer({
  children,
}: ThemeInitializerProps) {
  const [preference, setPreference] =
    useState<"system" | "light" | "dark">("system");

  useEffect(() => {
    let mounted = true;

    async function loadPreference() {
      try {
        const response = await fetch("/api/user/profile", {
          cache: "no-store",
        });

        if (response.ok && mounted) {
          const data = await response.json();
          const pref =
            data.profile?.themePreference ??
            "system";

          if (
            pref === "system" ||
            pref === "light" ||
            pref === "dark"
          ) {
            setPreference(pref);
          }
        }
      } catch {
        // Keep default "system"
      }
    }

    loadPreference();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <ThemeProvider
      initialPreference={preference}
    >
      {children}
    </ThemeProvider>
  );
}
