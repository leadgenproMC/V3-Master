export interface IntelligenceResult {
  priority: string;
  facts: string[];
  signals: string[];
  missing_data: string[];
  recommended_action: string;
  next_step: string;
}

export interface GenerationResult {
  summary: string;
  claim_refs: string[];
}

export interface CommercialAnalysisResult {
  intelligence: IntelligenceResult;
  generation: GenerationResult;
}
