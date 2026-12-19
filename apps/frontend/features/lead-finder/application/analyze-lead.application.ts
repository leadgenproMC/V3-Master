import {
  analyzeLead,
} from "../services/analyze-lead.service";

import type {
  AnalyzeLeadInput,
  AnalyzeLeadResult,
} from "../dto/analyze-lead.dto";

export async function analyzeLeadApplication(
  input: AnalyzeLeadInput
): Promise<AnalyzeLeadResult> {
  return analyzeLead(input);
}
