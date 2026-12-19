"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";

type PageParams = {
  workspaceId: string;
  prospectWorkspaceId: string;
  channel: string;
}

export default function ChannelPage() {
  const params = useParams();
  const { workspaceId, prospectWorkspaceId, channel } = params as { workspaceId: string; prospectWorkspaceId: string; channel: string };

  const [locale, setLocale] = useState<Locale>("es");
  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const dict = await getDictionary(locale as Locale);
        if (mounted) {
          setDictionary(dict);
        }
      } catch {
        // Ignore errors during initial load
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const t = dictionary?.prospectWorkspace ?? {};

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 antialiased flex flex-col">
      <WorkspaceHeader locale={locale} user={null} workspaceId={workspaceId} />
      <WorkspaceSidebar locale={locale} workspaceId={workspaceId} />
      <main className="flex-1 px-6 py-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8">
            <Link
              href={`/${locale}/workspace/${workspaceId}/prospect-workspaces/${prospectWorkspaceId}`}
              className="inline-flex items-center gap-2 text-[#6000FC] text-sm font-medium hover:text-[#6000FC]/80"
            >
              <span>←</span>
              {t?.backToWorkspace ?? "Volver al workspace"}
            </Link>
            <h1 className="mt-4 text-2xl font-bold text-white">
              {t?.channelTitle ?? "Canal"}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {t?.channelSubtitle ?? "Gestiona tu canal de prospección"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-8">
            <h3 className="text-sm font-semibold text-zinc-300 mb-4">
              {t?.channelDetails ?? "Detalles del canal"}
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-start pb-4 border-b border-white/10">
                <div>
                  <p className="text-sm text-zinc-400">
                    {t?.channelName ?? "Nombre del canal"}
                  </p>
                  <p className="text-base font-medium text-white">
                    {channel}
                  </p>
                </div>
              </div>
              <div className="flex justify-between items-start pb-4 border-b border-white/10">
                <div>
                  <p className="text-sm text-zinc-400">
                    {t?.workspaceId ?? "ID de workspace"}
                  </p>
                  <p className="text-base font-medium text-white">
                    {workspaceId}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-zinc-400">
                    {t?.prospectWorkspaceId ?? "ID de workspace de prospectos"}
                  </p>
                  <p className="text-base font-medium text-white">
                    {prospectWorkspaceId}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-8">
            <h3 className="text-sm font-semibold text-zinc-300 mb-4">
              {t?.channelConfig ?? "Configuración del canal"}
            </h3>
            <p className="text-sm text-zinc-400">
              {t?.channelConfigDesc ?? "Configura los parámetros de tu canal de prospección."}
            </p>
          </div>
        </div>
      </main>

    </div>
  );
}
