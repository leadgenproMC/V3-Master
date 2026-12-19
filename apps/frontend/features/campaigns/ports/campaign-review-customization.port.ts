import type { FlowNode } from "../types/campaign-flow.types";

export interface CampaignReviewCustomization {
  brandName: string;
  logoUrl: string | null;
  imageUrl: string | null;
  imageAlt: string;
  signature: string;
  footerText: string;
  termsText: string;
  termsUrl: string;
  privacyUrl: string;
  unsubscribeEnabled: boolean;
}

export interface CampaignReviewCustomizationPort {
  getForNode(input: {
    workspaceId: string;
    userId: string;
    node: FlowNode;
  }): Promise<CampaignReviewCustomization>;
}