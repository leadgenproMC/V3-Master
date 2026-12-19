export interface AnalyticsInsightItem {
  title: string;
  detail: string;
  evidence_keys: string[];
}

export interface AnalyticsInsightsResult {
  summary: string;
  findings: AnalyticsInsightItem[];
  recommendations: AnalyticsInsightItem[];
}