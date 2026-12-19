import { z } from "zod";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const persistedRecommendationsSchema = z.array(z.object({
  recommendationId: z.string().uuid(),
  acceptedAt: z.string().datetime().nullable(),
}).strict());

const acceptedRecommendationSchema = z.object({
  recommendation_id: z.string().uuid(),
  accepted_at: z.string().datetime(),
}).strict();

export interface DashboardStrategyPriorityInput {
  title: string;
  rationale: string;
  next_action: string;
  horizon: "now" | "this_week" | "monitor";
  evidence_keys: string[];
}

export async function persistDashboardStrategyRecommendations(input: {
  workspaceId: string;
  userId: string;
  language: "en" | "es";
  priorities: DashboardStrategyPriorityInput[];
}) {
  if (input.priorities.length === 0) {
    return [];
  }

  const { data, error } = await createSupabaseAdmin().rpc(
    "create_dashboard_strategy_recommendations",
    {
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
      p_language: input.language,
      p_recommendations: input.priorities,
    },
  );

  if (error) {
    throw error;
  }

  return persistedRecommendationsSchema.parse(data);
}

export async function acceptDashboardStrategyRecommendation(input: {
  workspaceId: string;
  userId: string;
  recommendationId: string;
}) {
  const { data, error } = await createSupabaseAdmin().rpc(
    "accept_dashboard_strategy_recommendation",
    {
      p_workspace_id: input.workspaceId,
      p_user_id: input.userId,
      p_recommendation_id: input.recommendationId,
    },
  );

  if (error) {
    throw error;
  }

  return acceptedRecommendationSchema.parse(data);
}
