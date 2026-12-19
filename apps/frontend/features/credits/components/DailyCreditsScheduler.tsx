"use client";

import { useEffect } from "react";

import {
  CreditServiceClient,
} from "@/core/credits/services/credit.service.client";

interface DailyCreditsSchedulerProps {
  workspaceId: string;
  userId: string;
}

export default function DailyCreditsScheduler({
  workspaceId,
  userId,
}: DailyCreditsSchedulerProps) {
  useEffect(() => {
    if (!workspaceId || !userId) {
      return;
    }

    (async () => {
      try {
        await CreditServiceClient.grantDailyCredits(
          workspaceId,
          userId,
        );
      } catch {
        // Si falla, el próximo acceso intentará de nuevo
      }
    })();
  }, [workspaceId, userId]);

  return null;
}
