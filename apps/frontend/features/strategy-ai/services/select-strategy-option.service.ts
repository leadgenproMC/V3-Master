import type {
  SelectedStrategyOption,
} from "../contracts/strategy-ai.contract";
import {
  getStrategyResultById,
  selectStrategyOption,
} from "../repositories/strategy-results.repository";

export interface SelectStrategyOptionServiceInput {
  workspaceId: string;
  userId: string;
  strategyResultId: string;
  strategyOptionId: string;
}

/**
 * A selection can only point to an option that belongs to the same result.
 * The relationship is validated server-side before persisting, and it is
 * enforced again by the composite foreign key in the database.
 */
export async function selectStrategyOptionService(
  input: SelectStrategyOptionServiceInput
): Promise<SelectedStrategyOption> {
  const strategyResult = await getStrategyResultById(
    input.workspaceId,
    input.userId,
    input.strategyResultId
  );

  if (!strategyResult) {
    throw new Error("STRATEGY_RESULT_NOT_FOUND");
  }

  const optionBelongsToResult = strategyResult.options.some(
    (option) => option.id === input.strategyOptionId
  );

  if (!optionBelongsToResult) {
    throw new Error("STRATEGY_OPTION_NOT_FOUND");
  }

  return selectStrategyOption(
    input.workspaceId,
    input.userId,
    input.strategyResultId,
    input.strategyOptionId
  );
}
