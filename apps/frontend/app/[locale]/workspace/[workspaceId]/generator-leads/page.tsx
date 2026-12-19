import { getServerContext } from "@/core/context/server-context";
import {
  getDictionary,
} from "@/core/i18n/get-dictionary";
import LeadGeneratorPageClient from "@/features/lead-generator/components/LeadGeneratorPageClient";
import { getLeadMetrics } from "@/features/lead-finder/services/lead-metrics.service";
import { getCampaignStatusSummary } from "@/features/campaigns/services/campaigns.service";

interface GeneratorLeadsPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function GeneratorLeadsPage({
  params,
}: GeneratorLeadsPageProps) {
  const {
    locale,
    workspaceId,
  } = await params;

  const {
    userId,
  } = await getServerContext(workspaceId);

  const dictionary =
    await getDictionary(locale as "es" | "en" | "it");

  const [leadMetrics, campaignStatuses] =
    await Promise.all([
      getLeadMetrics(workspaceId, userId),
      getCampaignStatusSummary(workspaceId, userId),
    ]);

  const activeCampaignsCount = campaignStatuses.byStatus.active ?? 0;

  return (
    <LeadGeneratorPageClient
      workspaceId={workspaceId}
      locale={locale}
      dictionary={dictionary["lead-generator"]}
      leadsTotal={leadMetrics.total}
      activeCampaignsCount={activeCampaignsCount}
      conversionRate={0}
    />
  );
}

