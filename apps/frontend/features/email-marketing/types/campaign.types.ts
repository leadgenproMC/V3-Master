export type CampaignAudience =
  | "all_leads"
  | "qualified_leads"
  | "custom";


export interface CreateCampaignInput {

  workspaceId: string;

  userId: string;

  campaignId: string;

  name: string;

  subject: string;

  html: string;

  audience: CampaignAudience;

}
