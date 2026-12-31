export interface AnalyzeRequest {
  workspace_id: string;
  tenant_type?: "b2b" | "b2c";
  owner_type?: "organization" | "personal";
  owner_id?: string;
  capability: string;
  question: string;
  context: Record<string, unknown>;
  language?: string;
  messages?: Array<{ role: string; content: string }>;
}

export interface AnalyzeResponse<TResult> {
  capability: string;
  result: TResult;
}
