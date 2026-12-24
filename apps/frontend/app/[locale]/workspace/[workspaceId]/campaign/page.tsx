import Link from "next/link";
import { ArrowLeft, BarChart3, Megaphone, Plus } from "lucide-react";

import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import { getCampaignsApplication, getCampaignMetricsApplication } from "@/features/campaigns/application/get-campaigns.application";
import CampaignListClient from "@/features/campaigns/components/CampaignListClient";

interface CampaignPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function CampaignPage({ params }: CampaignPageProps) {
  const { locale, workspaceId } = await params;
  const { userId } = await getServerContext(workspaceId);

  const dictionary = await getDictionary(locale as "es" | "en" | "it");

  const campaigns = await getCampaignsApplication(workspaceId, userId);
  const metrics = await getCampaignMetricsApplication(workspaceId, userId);

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          {dictionary.common.back}
        </Link>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#6000FF]/10">
                <Megaphone size={20} className="text-[#6000FF]" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Campaigns</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight">{dictionary.campaigns.title}</h1>
              </div>
            </div>

            <Link
              href={`/${locale}/workspace/${workspaceId}/workspace-editor`}
              className="inline-flex items-center gap-2 justify-center rounded-xl border border-[#6000FF]/30 bg-[#6000FF]/10 px-4 py-2 text-sm font-medium text-white transition hover:border-[#6000FF]/60 hover:bg-[#6000FF]/20"
            >
              <Plus size={16} />
              Nueva campaña
            </Link>

            <Link
              href={`/${locale}/workspace/${workspaceId}/analytics`}
              className="inline-flex items-center gap-2 justify-center rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white transition hover:border-white/20 hover:bg-white/[0.05]"
            >
              <BarChart3 size={16} />
              Analytics
            </Link>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">Activas</p>
            <p className="mt-3 text-3xl font-semibold text-white">{metrics.totalActive}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">Respuesta promedio</p>
            <p className="mt-3 text-3xl font-semibold text-white">{metrics.averageResponseRate}%</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">Total campañas</p>
            <p className="mt-3 text-3xl font-semibold text-white">{campaigns.length}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6">
          <h2 className="text-lg font-medium text-white">{dictionary.campaigns.title}</h2>
          <div className="mt-5">
            <CampaignListClient
              campaigns={campaigns}
              locale={locale}
              workspaceId={workspaceId}
              dictionary={dictionary.campaigns}
            />
          </div>
        </section>
      </div>
    </main>
  );
}


