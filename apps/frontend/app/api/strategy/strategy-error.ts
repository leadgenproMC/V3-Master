const STRATEGY_ERROR_STATUS: Record<string, number> = {
  PROSPECT_WORKSPACE_NOT_FOUND: 404,
  STRATEGY_RESULT_NOT_FOUND: 404,
  STRATEGY_OPTION_NOT_FOUND: 404,
};

export interface StrategyErrorResolution {
  status: number;
  error: string;
}

export function resolveStrategyError(
  error: unknown
): StrategyErrorResolution {
  const message =
    error instanceof Error ? error.message : "UNKNOWN_ERROR";

  return {
    status: STRATEGY_ERROR_STATUS[message] ?? 500,
    error: message,
  };
}
