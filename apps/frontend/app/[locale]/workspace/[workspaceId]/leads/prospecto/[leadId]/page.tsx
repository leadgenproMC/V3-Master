import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import { getLeadApplication } from "@/features/lead-finder/application/get-lead.application";
import { buildProfileDataFromLead } from "@/features/prospect-profile/services/analyze-prospect.service";
import LeadProfile from "@/features/prospect-profile/components/LeadProfile";

interface LeadProfilePageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
    leadId: string;
  }>;
}

export default async function LeadProfilePage({
  params,
}: LeadProfilePageProps) {
  const { locale, leadId, workspaceId } = await params;

  const context = await getServerContext(workspaceId);

  const dictionary = await getDictionary(
    locale as "es" | "en" | "it"
  );

  const lead = await getLeadApplication({
    workspaceId,
    leadId,
    userId: context.userId,
  });

  if (!lead) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          href={`/${locale}/workspace/${workspaceId}/leads`}
          className="inline-flex items-center gap-2 text-sm text-white/45 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          {dictionary.prospectProfile.viewLeads}
        </Link>

        <div className="mt-5 sm:mt-6">
          <p className="text-sm text-red-400">Lead no encontrado.</p>
        </div>
      </main>
    );
  }

  const profileData = buildProfileDataFromLead(lead);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href={`/${locale}/workspace/${workspaceId}/leads`}
        className="inline-flex items-center gap-2 text-sm text-white/40 transition hover:text-white"
      >
        <ArrowLeft size={15} />
        {dictionary.prospectProfile.viewLeads}
      </Link>

      <div className="mt-5 sm:mt-6">
        <LeadProfile
          lead={lead}
          profileData={profileData}
          workspaceId={workspaceId}
          locale={locale}
          dictionary={dictionary.prospectProfile}
        />
      </div>
    </main>
  );
}

