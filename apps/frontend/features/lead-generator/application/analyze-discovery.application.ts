import {
  analyzeDiscovery,
} from "../services/analyze-discovery.service";

import type {
  AnalyzeDiscoveryInput,
  AnalyzeDiscoveryResult,
} from "../dto/analyze-discovery.dto";

export async function analyzeDiscoveryApplication(
  input: AnalyzeDiscoveryInput
): Promise<AnalyzeDiscoveryResult> {
  return analyzeDiscovery(input);
}
