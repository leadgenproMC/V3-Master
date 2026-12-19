export interface LeadIntelligence {
  priority: string;
  facts: string[];
  signals: string[];
  missingData: string[];
  recommendedAction: string;
  nextStep: string;
  summary: string;
}
