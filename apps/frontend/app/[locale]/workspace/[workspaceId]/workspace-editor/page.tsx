import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { getUser } from "@/core/auth/server/get-user";
import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import { getCampaignByIdApplication } from "@/features/campaigns/application/get-campaigns.application";
import { resolveCampaignDraftContextApplication } from "@/features/workspace-editor/application/resolve-campaign-draft-context.application";
import { campaignDraftContextSchema } from "@/features/workspace-editor/contracts/campaign-draft-context.contract";
import WorkspaceEditorClient from "@/features/workspace-editor/components/WorkspaceEditorClient";
import type { ResolvedCampaignDraftContext } from "@/features/workspace-editor/services/resolve-campaign-draft-context.service";

interface WorkspaceEditorPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
  searchParams: Promise<{
    campaignId?: string;
    nodeId?: string;
    sourceProspectWorkspaceId?: string;
    strategyResultId?: string;
    selectedStrategyOptionId?: string;
  }>;
}

export default async function WorkspaceEditorPage({
  params,
  searchParams,
}: WorkspaceEditorPageProps) {
  const { locale, workspaceId } = await params;
  const {
    campaignId,
    nodeId,
    sourceProspectWorkspaceId,
    strategyResultId,
    selectedStrategyOptionId,
  } = await searchParams;

  const serverContext = await getServerContext(workspaceId);
  const authenticatedWorkspaceId = serverContext.workspaceId;

  const user = await getUser();

  const dictionary = await getDictionary(locale as "es" | "en" | "it");

  const campaign = campaignId
    ? await getCampaignByIdApplication(authenticatedWorkspaceId, campaignId, serverContext.userId)
    : null;

  let resolvedCampaignDraftContext: ResolvedCampaignDraftContext | undefined;

  if (!campaignId) {
    const hasAnyDraftContextParam =
      sourceProspectWorkspaceId !== undefined ||
      strategyResultId !== undefined ||
      selectedStrategyOptionId !== undefined;

    if (hasAnyDraftContextParam) {
      const parsedDraftContext = campaignDraftContextSchema.safeParse({
        sourceProspectWorkspaceId,
        strategyResultId,
        selectedStrategyOptionId,
      });

      if (!parsedDraftContext.success) {
        notFound();
      }

        resolvedCampaignDraftContext =
          await resolveCampaignDraftContextApplication({
            authenticatedWorkspaceId,
            userId: user?.id ?? "",
            draftContext: parsedDraftContext.data,
          });
    }
  }

  if (campaignId && !campaign) {
    return (
      <main className="flex h-full flex-col text-white">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-4">
          <Link
            href={`/${locale}/workspace/${workspaceId}/campaign`}
            className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
          >
            <ArrowLeft size={15} />
            {dictionary.common.back}
          </Link>

          <h1 className="flex-1 text-lg font-semibold">
            {dictionary.workspaceEditor.notFound}
          </h1>
        </div>

        <div className="flex flex-1 items-center justify-center px-6">
          <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-8 text-center">
            <p className="text-white/70">
              {dictionary.workspaceEditor.notFoundDesc}
            </p>

            <Link
              href={`/${locale}/workspace/${workspaceId}/campaign`}
              className="mt-5 inline-flex rounded-lg bg-white/5 px-4 py-2 text-sm text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              {dictionary.campaigns.title}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex h-full min-h-0 flex-1 flex-col text-white max-lg:h-auto max-lg:min-h-0 max-lg:flex-none">
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-4">
        <Link
          href={
            campaign
              ? `/${locale}/workspace/${workspaceId}/campaign/${campaign.id}`
              : `/${locale}/workspace/${workspaceId}/dashboard`
          }
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          {campaign
            ? dictionary.workspaceEditor.backCampaign
            : dictionary.common.back}
        </Link>

        <h1 className="flex-1 text-lg font-semibold">
          {campaign
            ? dictionary.workspaceEditor.modify
            : dictionary.workspaceEditor.title}
        </h1>
      </div>

      <div className="flex h-full min-h-0 flex-1 overflow-hidden px-6 py-4 max-lg:h-auto max-lg:min-h-0 max-lg:flex-none max-lg:overflow-visible">
        <WorkspaceEditorClient
          key={`${campaign?.id ?? "new"}:${nodeId ?? ""}`}
          workspaceId={authenticatedWorkspaceId}
          locale={locale}
          campaignId={campaign?.id}
          initialFlow={campaign?.flow ?? null}
          initialSelectedNodeId={nodeId ?? null}
          resolvedCampaignDraftContext={resolvedCampaignDraftContext}
          dictionary={{
            ...dictionary.workspaceEditor,
            nodeEditor: dictionary.nodeEditor,
          }}
        />
      </div>
    </main>
  );
}

