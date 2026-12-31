import {
  emailCampaignService,
} from "@/core/email/services/email-campaign.service";

import type {
  CreateCampaignInput,
  CampaignAudience,
} from "../types/campaign.types";

class EmailMarketingService {

  async createCampaign(
    input: CreateCampaignInput
  ) {

    return emailCampaignService.createCampaign({

      workspaceId:
        input.workspaceId,

      userId:
        input.userId,

      name:
        input.name,

      subject:
        input.subject,

      html:
        input.html,

      audience:
        input.audience,

    });

  }

  async getCampaign(
    campaignId: string,
    workspaceId: string,
    userId: string
  ) {

    return emailCampaignService.getCampaign(
      campaignId,
      workspaceId,
      userId
    );

  }

  async getWorkspaceCampaigns(
    workspaceId: string,
    userId: string
  ) {

    return emailCampaignService.getWorkspaceCampaigns(
      workspaceId,
      userId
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

    return emailCampaignService.updateCampaign(
      workspaceId,
      userId,
      campaignId,
      values
    );

  }

  async deleteCampaign(
    workspaceId: string,
    userId: string,
    campaignId: string
  ) {

    return emailCampaignService.deleteCampaign(
      workspaceId,
      userId,
      campaignId
    );

  }

}

export const emailMarketingService =
  new EmailMarketingService();
