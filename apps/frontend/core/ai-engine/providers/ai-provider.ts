import type {
  AnalyzeRequest,
  AnalyzeResponse,
} from "../contracts/analyze.contract";

export interface AIProvider {
  analyze<TResult>(
    request: AnalyzeRequest,
    options?: { headers?: Record<string, string> }
  ): Promise<AnalyzeResponse<TResult>>;
}
