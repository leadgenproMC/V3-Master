import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import { getCampaignByIdApplication } from "@/features/campaigns/application/get-campaigns.application";
import CampaignDetailClient from "@/features/campaigns/components/CampaignDetailClient";
import LegacyEmailCampaignFallback from "@/features/campaigns/adapters/LegacyEmailCampaignFallback";

interface CampaignDetailPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
    campaignId: string;
  }>;
  searchParams: Promise<{
    nodeId?: string;
  }>;
}

export default async function CampaignDetailPage({
  params,
  searchParams,
}: CampaignDetailPageProps) {
  const { locale, campaignId, workspaceId } = await params;
  const { nodeId } = await searchParams;
  const { userId } = await getServerContext(workspaceId);

  const dictionary = await getDictionary(locale as "es" | "en" | "it");

  const campaign = await getCampaignByIdApplication(workspaceId, campaignId, userId);

  if (!campaign) {
    return (
      <main className="min-h-full text-white">
        <div className="mx-auto w-full max-w-5xl space-y-6 pt-6">
          <Link
            href={`/${locale}/workspace/${workspaceId}/campaign`}
            className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
          >
            <ArrowLeft size={15} />
            {dictionary.common.back}
          </Link>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-white/60">{dictionary.campaigns.notFound}</p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link
          href={`/${locale}/workspace/${workspaceId}/campaign`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          {dictionary.common.back}
        </Link>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Campaña</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{campaign.name}</h1>
          <p className="mt-2 text-sm text-white/60">ID: {campaign.id}</p>
        </section>

        <CampaignDetailClient
          key={`${campaign.id}:${nodeId ?? ""}`}
          campaign={campaign}
          locale={locale}
          workspaceId={workspaceId}
          initialSelectedNodeId={nodeId}
          dictionary={dictionary.campaigns}
        />
        {(
          campaign.channel === "email" ||
          campaign.channel === "multi"
        ) && !campaign.flow ? (
          <LegacyEmailCampaignFallback
            workspaceId={workspaceId}
            campaignId={campaign.id}
          />
        ) : null}
      </div>
    </main>
  );
}



