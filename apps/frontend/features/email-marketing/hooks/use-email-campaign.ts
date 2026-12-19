"use client";

import {
  useState,
} from "react";

import type {
  CreateCampaignInput,
} from "../types/campaign.types";

export function useEmailCampaign() {
  const [
    loading,
    setLoading,
  ] = useState(false);

  async function createCampaign(
    input: CreateCampaignInput
  ) {
    setLoading(true);

    try {
      const response = await fetch(
        "/api/email-campaigns",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            campaignId: input.campaignId,
            name: input.name,
            subject: input.subject,
            html: input.html,
            audience: input.audience,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || "ERROR_CREATING_EMAIL_CAMPAIGN"
        );
      }

      return result.campaign;
    } finally {
      setLoading(false);
    }
  }

  return {
    createCampaign,
    loading,
  };
}
