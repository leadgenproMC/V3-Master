export interface AnalyzeLeadInput {
  workspaceId: string;
  leadId: string;
  userId: string;
  language?: string;
}

export interface AnalyzeLeadResult {
  priority: string;
  facts: string[];
  signals: string[];
  missingData: string[];
  recommendedAction: string;
  nextStep: string;
  summary: string;
}
