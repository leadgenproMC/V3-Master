import type {
  StrategyResult,
} from "../contracts/strategy-ai.contract";
import {
  executeStrategyService,
} from "../services/execute-strategy.service";

export interface ExecuteStrategyApplicationInput {
  workspaceId: string;
  prospectWorkspaceId: string;
  userId: string;
  userInput?: string;
}

export async function executeStrategyApplication(
  input: ExecuteStrategyApplicationInput
): Promise<StrategyResult> {
  return executeStrategyService(input);
}
