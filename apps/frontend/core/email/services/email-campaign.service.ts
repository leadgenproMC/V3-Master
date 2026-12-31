import {
  createEmailCampaign,
  getEmailCampaignById,
  getWorkspaceEmailCampaigns,
  updateEmailCampaign,
  deleteEmailCampaign,
} from "@/core/repositories/email-campaigns.repository";

import type {
  EmailCampaign,
  CampaignAudience,
} from "../types/email.types";

export class EmailCampaignService {

  async createCampaign(params: {
    workspaceId: string;
    userId: string;
    name: string;
    subject: string;
    html: string;
    audience: CampaignAudience;
  }): Promise<EmailCampaign> {

    const campaign: EmailCampaign = {

      id:
        crypto.randomUUID(),

      workspaceId:
        params.workspaceId,

      name:
        params.name,

      subject:
        params.subject,

      html:
        params.html,

      audience:
        params.audience,

      status:
        "draft",

      createdAt:
        new Date().toISOString(),

    };

    await createEmailCampaign(
      {
        ...campaign,
        userId: params.userId,
      },
      undefined
    );

    return campaign;

  }

  async getCampaign(
    campaignId: string,
    workspaceId: string,
    userId: string
  ) {

    return getEmailCampaignById(
      campaignId,
      workspaceId,
      userId,
      undefined
    );

  }

  async getWorkspaceCampaigns(
    workspaceId: string,
    userId: string
  ) {

    return getWorkspaceEmailCampaigns(
      workspaceId,
      userId,
      undefined
    );

  }

  async updateCampaign(
    workspaceId: string,
    userId: string,
    campaignId: string,
    values: {
      name?: string;
      subject?: string;
      html?: string;
      audience?: CampaignAudience;
      status?: string;
    }
  ) {

    return updateEmailCampaign(
      campaignId,
      workspaceId,
      userId,
      values
    );

  }

  async deleteCampaign(
    workspaceId: string,
    userId: string,
    campaignId: string
  ) {

    return deleteEmailCampaign(
      campaignId,
      workspaceId,
      userId
    );

  }

}

export const emailCampaignService =
  new EmailCampaignService();
