import type {
  StrategyResultView,
} from "../contracts/strategy-ai.contract";
import {
  getSelectedStrategyOption,
  getStrategyResultById,
} from "../repositories/strategy-results.repository";

export interface GetStrategyResultServiceInput {
  workspaceId: string;
  userId: string;
  strategyResultId: string;
}

export async function getStrategyResultService(
  input: GetStrategyResultServiceInput
): Promise<StrategyResultView | null> {
  const strategyResult = await getStrategyResultById(
    input.workspaceId,
    input.userId,
    input.strategyResultId
  );

  if (!strategyResult) {
    return null;
  }

  const selection = await getSelectedStrategyOption(
    input.strategyResultId
  );

  return {
    strategyResult,
    selection,
  };
}
