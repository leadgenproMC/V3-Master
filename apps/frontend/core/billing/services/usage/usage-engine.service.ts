import type { Plan } from "@/core/billing/types/billing.types";

type FeatureKey =
  | "ai.generate"
  | "leads.export"
  | "analytics.advanced";



const FEATURE_LIMITS: Record<
  Plan,
  Record<FeatureKey, number | "unlimited">
> = {

  free: {
    "ai.generate": 10,
    "leads.export": 5,
    "analytics.advanced": 0,
  },


  pro: {
    "ai.generate": 200,
    "leads.export": 50,
    "analytics.advanced": 20,
  },


  premium: {
  "ai.generate": "unlimited",
  "leads.export": "unlimited",
  "analytics.advanced": "unlimited",
},

};



export async function assertUsageLimit({
  plan,
  feature,
  usage,
}: {
  plan: Plan;
  feature: FeatureKey;
  usage: number;
}) {


  const limit =
    FEATURE_LIMITS[plan][feature];


  if (limit === "unlimited") {
    return true;
  }


  if (usage >= limit) {
    throw new Error(
      "USAGE_LIMIT_REACHED"
    );
  }


  return true;
}