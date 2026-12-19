import type {
  AnalyzeRequest,
  AnalyzeResponse,
} from "../contracts/analyze.contract";

export async function analyzeWithAIEngine<TResult>(
  request: AnalyzeRequest
): Promise<AnalyzeResponse<TResult>> {
  const response = await fetch("/api/ai/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const detail = await response.text();

    throw new Error(
      `AI_ANALYZE_REQUEST_FAILED:${response.status}:${detail}`
    );
  }

  return (await response.json()) as AnalyzeResponse<TResult>;
}
