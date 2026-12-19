export type {
  AnalyticsOverview,
  AnalyticsDashboardData,
  FunnelStage,
  FunnelData,
  MetricDefinition,
  MetricResult,
  Prediction,
  Report,
  Recommendation,
  AnalyticsInsight,
  AnalyticsInsightsResult,
  ChannelPerformance,
  ConversionFunnel,
  AnalyticsPeriod,
  AnalyticsPeriodRange,
} from "./types/analytics-domain.types";

export type {
  AnalyticsInsightItem,
  AnalyticsInsightsResult as AnalyticsInsightsResultLegacy,
} from "./types/analytics-insights.types";

export {
  analyticsPeriods,
} from "./types/analytics-domain.types";

export {
  getAnalyticsOverviewApplication,
} from "./application/get-analytics-overview.application";

export {
  getAnalyticsInsightsApplication,
} from "./application/get-analytics-insights.application";

export type {
  GetAnalyticsInsightsInput,
} from "./application/get-analytics-insights.application";

import AnalyticsDashboardClient from "./components/AnalyticsDashboardClient";

export { AnalyticsDashboardClient };

export {
  useAnalytics,
} from "./hooks/use-analytics";
