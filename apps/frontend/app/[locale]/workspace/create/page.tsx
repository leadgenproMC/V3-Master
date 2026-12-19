"use client";

import { useEffect, useState } from "react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";

interface CreatePersonalSpaceDictionary {
  title: string;
  orgName: string;
  orgSlug: string;
  create: string;
  cancel: string;
  creating: string;
  error: string;
  success: string;
}

interface CreatePersonalSpaceProps {
  params: Promise<{
    locale: string;
  }>;
}

export default function CreatePersonalSpacePage({
  params,
}: CreatePersonalSpaceProps) {
  const [dictionary, setDictionary] =
    useState<Record<string, unknown> | null>(null);
  const [user, setUser] = useState<any>(null);
  const [locale, setLocale] = useState<Locale>("es");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const { locale: loc } = await params;
        if (!mounted) return;
        setLocale(loc as Locale);

        const dict = await getDictionary(loc as Locale);
        if (!mounted) return;
        setDictionary(dict);

        const response =
          await fetch("/api/user/profile", {
            cache: "no-store",
          });

        if (response.ok) {
          const data = await response.json();
          if (!mounted) return;
          setUser(data);
        }
      } catch {
        // Ignorar errores de carga inicial.
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const dict = dictionary as unknown as CreatePersonalSpaceDictionary;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    setError("");
    setCreating(true);

    try {

      const response =
        await fetch(
          "/api/workspaces/personal",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              displayName: displayName || undefined,
            }),
          }
        );

      if (!response.ok) {

        const data =
          await response.json();

        setError(
          data.error || "No se pudo crear el espacio personal."
        );

        setCreating(false);

        return;

      }

      const data =
        await response.json();

      setWorkspaceId(
        data.workspace?.id ?? null
      );

      setSuccess(true);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado."
      );

      setCreating(false);
    }
  };

  const activeWorkspaceId =
    user?.workspace_id ?? workspaceId ?? "";

  return (
    <div
      className="
        min-h-screen
        bg-[#09090b]
        text-zinc-100
        antialiased
        flex
        flex-col
      "
    >
      <WorkspaceHeader
        locale={locale}
        user={user}
        workspaceId={activeWorkspaceId}
        mobileMenuOpen={mobileSidebarOpen}
        onMenuToggle={() =>
          setMobileSidebarOpen((current) => !current)
        }
      />

      <WorkspaceSidebar
        locale={locale}
        workspaceId={activeWorkspaceId}
        mobileOpen={mobileSidebarOpen}
        onExpandedChange={setSidebarExpanded}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main
        className="
          flex-1
          overflow-y-auto
          p-6
          lg:pl-[4rem]
        "
      >
        <div
          className="
            max-w-md
            mx-auto
            rounded-2xl
            border
            border-zinc-800
            bg-zinc-950
            p-8
            shadow-2xl
          "
        >
          <h1
            className="
              mb-6
              text-2xl
              font-semibold
              text-white
            "
          >
            {dict?.title ?? "Crear espacio personal"}
          </h1>

          <form
            onSubmit={handleSubmit}
            className="
              space-y-4
            "
          >
            <div>
              <label
                htmlFor="displayName"
                className="
                  block
                  text-sm
                  font-medium
                  text-zinc-300
                  mb-1
                "
              >
                {dict?.orgName ?? "Nombre de tu espacio personal"}
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={
                  (e) =>
                    setDisplayName(e.target.value)
                }
                className="
                  w-full
                  rounded-lg
                  border
                  border-zinc-700
                  bg-zinc-900
                  px-4
                  py-2
                  text-zinc-100
                  focus:border-[#6000fc]
                  focus:ring-1
                  focus:ring-[#6000fc]
                  transition
                "
                placeholder="Mi espacio"
              />
            </div>

            {error && (
              <p
                className="
                  text-sm
                  text-red-400
                "
              >
                {error}
              </p>
            )}

            <div
              className="
                flex
                gap-3
                mt-2
              "
            >
              <button
                type="button"
                onClick={() => {
                  setDisplayName("");
                  setError("");
                  setSuccess(false);
                }}
                className="
                  flex-1
                  rounded-lg
                  border
                  border-zinc-700
                  bg-zinc-900
                  px-4
                  py-2
                  text-sm
                  font-medium
                  text-zinc-300
                  hover:bg-zinc-800
                  transition
                  disabled:opacity-50
                "
              >
                {dict?.cancel ?? "Cancelar"}
              </button>

              <button
                type="submit"
                disabled={creating}
                className="
                  flex-1
                  rounded-lg
                  bg-[#6000fc]
                  px-4
                  py-2
                  text-sm
                  font-medium
                  text-zinc-950
                  hover:bg-[#5200e5]
                  transition
                  disabled:opacity-50
                  disabled:cursor-not-allowed
                "
              >
                {creating
                  ? dict?.creating ?? "Creando..."
                  : dict?.create ?? "Crear"}
              </button>
            </div>

            {success && workspaceId && (
              <div
                className="
                  mt-4
                  p-3
                  rounded-lg
                  bg-emerald-900/20
                  border
                  border-emerald-500/30
                  text-emerald-300
                  text-sm
                "
              >
                {dict?.success ?? "Espacio personal creado"}
                {": "}
                <button
                  type="button"
                  onClick={() => {
                    window.location.href =
                      `/${locale}/workspace/${workspaceId}`;
                  }}
                  className="
                    mt-2
                    underline
                    text-emerald-400
                    hover:text-emerald-300
                  "
                >
                  Ir a tu espacio personal
                </button>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
