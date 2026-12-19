import type {
  SelectedStrategyOption,
} from "../contracts/strategy-ai.contract";
import {
  selectStrategyOptionService,
} from "../services/select-strategy-option.service";

export interface SelectStrategyOptionApplicationInput {
  workspaceId: string;
  userId: string;
  strategyResultId: string;
  strategyOptionId: string;
}

export async function selectStrategyOptionApplication(
  input: SelectStrategyOptionApplicationInput
): Promise<SelectedStrategyOption> {
  return selectStrategyOptionService(input);
}
