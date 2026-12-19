import type {
  ReportingPeriod,
  SnapshotDistributions,
  TemporalMetrics,
} from "./stadistics-overview.types";

export interface StadisticsReadModel {
  period: ReportingPeriod;
  temporal: TemporalMetrics;
  snapshots: SnapshotDistributions;
}