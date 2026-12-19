import {
  analyzeProspect,
  buildProfileDataFromLead,
} from "../services/analyze-prospect.service";

import type {
  AnalyzeProspectInput,
} from "../dto/analyze-prospect.dto";

export async function analyzeProspectApplication(
  input: AnalyzeProspectInput
) {
  return analyzeProspect(input);
}

export { buildProfileDataFromLead };
