export type StadisticsLeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "won"
  | "lost";

export type StadisticsLeadQualification =
  | "pending"
  | "Alta oportunidad"
  | "Oportunidad"
  | "Por revisar"
  | "Baja";

export type StadisticsCampaignStatus =
  | "draft"
  | "active"
  | "completed"
  | "scheduled"
  | "paused";

export type StadisticsCampaignChannel =
  | "email"
  | "whatsapp"
  | "social"
  | "multi";

export interface ReportingPeriod {
  from: string;
  to: string;
}

export type Count = number;

export type DistributionKey<Known extends string> =
  | { kind: "known"; value: Known }
  | { kind: "unexpected"; value: string }
  | { kind: "missing"; value: null };

export interface DistributionBucket<Known extends string> {
  key: DistributionKey<Known>;
  count: Count;
}

export interface SnapshotDistribution<Known extends string> {
  buckets: DistributionBucket<Known>[];
}

export interface TemporalMetrics {
  leadsCreated: Count;
  generationRuns: Count;
  leadsGenerated: Count;
  campaignsCreated: Count;
}

export interface SnapshotDistributions {
  leadsByStatus: SnapshotDistribution<StadisticsLeadStatus>;
  leadsByQualification: SnapshotDistribution<StadisticsLeadQualification>;
  campaignsByStatus: SnapshotDistribution<StadisticsCampaignStatus>;
  campaignsByChannel: SnapshotDistribution<StadisticsCampaignChannel>;
}

export interface StadisticsOverview {
  period: ReportingPeriod;
  temporal: TemporalMetrics;
  snapshots: SnapshotDistributions;
}