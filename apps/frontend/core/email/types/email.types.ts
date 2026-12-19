export type EmailStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed";


export type CampaignAudience =
  | "all_leads"
  | "qualified_leads"
  | "custom";


export interface EmailCampaign {

  id:string;

  workspaceId:string;

  name:string;

  subject:string;

  html:string;

  audience:CampaignAudience;

  status:EmailStatus;

  createdAt:string;

}