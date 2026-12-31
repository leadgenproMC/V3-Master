"use client";

import { useRouter } from "next/navigation";

import ProspectStrategyPanel from "./ProspectStrategyPanel";

interface ProspectStrategyPanelWrapperProps {
  workspaceId: string;
  prospectWorkspaceId: string;
  locale: string;
}

export default function ProspectStrategyPanelWrapper({
  workspaceId,
  prospectWorkspaceId,
  locale,
}: ProspectStrategyPanelWrapperProps) {
  const router = useRouter();

  return (
    <ProspectStrategyPanel
      workspaceId={workspaceId}
      prospectWorkspaceId={prospectWorkspaceId}
      locale={locale}
      onStrategySelected={(selection) => {
        router.push(
          `/${locale}/workspace/${workspaceId}/workspace-editor?sourceProspectWorkspaceId=${prospectWorkspaceId}&strategyResultId=${selection.strategyResultId}&selectedStrategyOptionId=${selection.strategyOptionId}`
        );
      }}
    />
  );
}
