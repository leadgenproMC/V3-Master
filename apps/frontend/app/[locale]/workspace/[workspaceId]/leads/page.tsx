import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import { locales, type Locale } from "@/core/i18n/config";
import { getLeadsApplication } from "@/features/lead-finder/application/get-leads.application";
import { getLeadMetrics } from "@/features/lead-finder/services/lead-metrics.service";
import type { LeadFinderPageCopy } from "@/features/lead-finder/types/lead-finder-page-copy.types";
import LeadsPageClient from "@/features/lead-finder/components/LeadsPageClient";

interface LeadsPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export default async function LeadsPage({
  params,
}: LeadsPageProps) {
  const { locale, workspaceId } = await params;
  if (!isLocale(locale)) {
    throw new Error(`UNSUPPORTED_LOCALE: ${locale}`);
  }

  const context = await getServerContext(workspaceId);

  const [metrics, leads, dictionary] = await Promise.all([
    getLeadMetrics(workspaceId, context.userId),
    getLeadsApplication({
      workspaceId,
      userId: context.userId,
    }),
    getDictionary(locale),
  ]);

  return (
    <LeadsPageClient
      initialLeads={leads}
      metrics={metrics}
      workspaceId={workspaceId}
      locale={locale}
      copy={dictionary.leadFinderPage as LeadFinderPageCopy}
    />
  );
}

