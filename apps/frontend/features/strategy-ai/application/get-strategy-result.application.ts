import type {
  StrategyResultView,
} from "../contracts/strategy-ai.contract";
import {
  getStrategyResultService,
} from "../services/get-strategy-result.service";

export interface GetStrategyResultApplicationInput {
  workspaceId: string;
  strategyResultId: string;
}

export async function getStrategyResultApplication(
  input: GetStrategyResultApplicationInput
): Promise<StrategyResultView | null> {
  return getStrategyResultService(input);
}
