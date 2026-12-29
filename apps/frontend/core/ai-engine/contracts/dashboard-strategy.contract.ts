import { z } from "zod";

import {
  dashboardStrategyResultSchema,
} from "@/features/dashboard/contracts/dashboard-strategy.contract";

export type DashboardStrategyResult = z.infer<
  typeof dashboardStrategyResultSchema
>;

export function validateDashboardStrategyResult(
  result: unknown
): DashboardStrategyResult {
  return dashboardStrategyResultSchema.parse(result);
}

export { dashboardStrategyResultSchema };
