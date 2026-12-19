"use client";

import { useEffect, useState } from "react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";

interface CreateOrganizationDictionary {
  title: string;
  orgName: string;
  orgSlug: string;
  create: string;
  cancel: string;
  creating: string;
  error: string;
  success: string;
}

interface CreateOrganizationProps {
  params: Promise<{
    locale: string;
  }>;
}

export default function CreateOrganizationPage({
  params,
}: CreateOrganizationProps) {
  const [dictionary, setDictionary] =
    useState<Record<string, unknown> | null>(null);
  const [user, setUser] = useState<any>(null);
  const [locale, setLocale] = useState<Locale>("es");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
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

  const dict = dictionary as unknown as CreateOrganizationDictionary;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    setError("");
    setCreating(true);

    try {

      const response =
        await fetch(
          "/api/organizations",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name,
              slug: slug || undefined,
            }),
          }
        );

      if (!response.ok) {

        const data =
          await response.json();

        setError(
          data.error || "No se pudo crear la organización."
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
            {dict?.title ?? "Crear organización"}
          </h1>

          <form
            onSubmit={handleSubmit}
            className="
              space-y-4
            "
          >
            <div>
              <label
                htmlFor="orgName"
                className="
                  block
                  text-sm
                  font-medium
                  text-zinc-300
                  mb-1
                "
              >
                {dict?.orgName ?? "Nombre de la organización"}
              </label>
              <input
                id="orgName"
                type="text"
                value={name}
                onChange={
                  (e) =>
                    setName(e.target.value)
                }
                required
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
                placeholder="Mi empresa"
              />
            </div>

            <div>
              <label
                htmlFor="orgSlug"
                className="
                  block
                  text-sm
                  font-medium
                  text-zinc-300
                  mb-1
                "
              >
                {dict?.orgSlug ?? "Identificador (slug)"}
              </label>
              <input
                id="orgSlug"
                type="text"
                value={slug}
                onChange={
                  (e) =>
                    setSlug(e.target.value)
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
                placeholder="mi-empresa"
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
                  setName("");
                  setSlug("");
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
                disabled={creating || !name}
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
                {dict?.success ?? "Organización creada"}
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
                  Ir al espacio de trabajo
                </button>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
