"use client";

import EmailCampaignPanel from "@/features/email-marketing/components/EmailCampaignPanel";

interface LegacyEmailCampaignFallbackProps {
  campaignId: string;
  workspaceId: string;
}

export default function LegacyEmailCampaignFallback({
  campaignId,
  workspaceId,
}: LegacyEmailCampaignFallbackProps) {
  return (
    <EmailCampaignPanel
      campaignId={campaignId}
      workspaceId={workspaceId}
    />
  );
}