import type {
  DiscoveryAnalysisResult,
} from "@/core/ai-engine/contracts/discovery-analysis.contract";

export interface AnalyzeDiscoveryInput {
  workspaceId: string;
  userId: string;
  prospectId?: string;
  question: string;
  language?: string;
  messages?: Array<{ role: string; content: string }>;
}

export type AnalyzeDiscoveryResult =
  DiscoveryAnalysisResult;
