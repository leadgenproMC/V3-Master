import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

import type {
  DistributionKey,
  DistributionBucket,
  ReportingPeriod,
  SnapshotDistribution,
  SnapshotDistributions,
  StadisticsCampaignChannel,
  StadisticsCampaignStatus,
  StadisticsLeadQualification,
  StadisticsLeadStatus,
  TemporalMetrics,
} from "../types/stadistics-overview.types";
import type { StadisticsReadModel } from "../types/stadistics-read-model.types";

export interface StadisticsRepository {
  getOverview(
    workspaceId: string,
    userId: string,
    period: ReportingPeriod
  ): Promise<StadisticsReadModel>;
}

const PAGE_SIZE = 500;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

const leadStatuses: readonly StadisticsLeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "won",
  "lost",
];

const leadQualifications: readonly StadisticsLeadQualification[] = [
  "pending",
  "Alta oportunidad",
  "Oportunidad",
  "Por revisar",
  "Baja",
];

const campaignStatuses: readonly StadisticsCampaignStatus[] = [
  "draft",
  "active",
  "completed",
  "scheduled",
  "paused",
];

const campaignChannels: readonly StadisticsCampaignChannel[] = [
  "email",
  "whatsapp",
  "social",
  "multi",
];

function requireCount(value: unknown, field: string): number {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`INVALID_STADISTICS_COUNT:${field}`);
    }

    return value;
  }

  if (typeof value === "bigint") {
    if (value < 0n || value > MAX_SAFE_BIGINT) {
      throw new Error(`INVALID_STADISTICS_COUNT:${field}`);
    }

    return Number(value);
  }

  throw new Error(`INVALID_STADISTICS_COUNT:${field}`);
}

function requireColumn(row: unknown, column: string): unknown {
  if (typeof row !== "object" || row === null || !(column in row)) {
    throw new Error(`INVALID_STADISTICS_ROW:${column}`);
  }

  return Reflect.get(row, column);
}

async function readAllRows(
  queryPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: unknown | null }>
): Promise<unknown[]> {
  const rows: unknown[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await queryPage(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    if (!Array.isArray(data)) {
      throw new Error("INVALID_STADISTICS_QUERY_RESULT");
    }

    const page: unknown[] = data;
    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      return rows;
    }

    offset += PAGE_SIZE;
  }
}

function isKnownValue<Known extends string>(
  value: string,
  knownValues: readonly Known[]
): value is Known {
  return knownValues.some((knownValue) => knownValue === value);
}

function distributionKey<Known extends string>(
  value: unknown,
  knownValues: readonly Known[]
): DistributionKey<Known> {
  if (value === null) {
    return { kind: "missing", value: null };
  }

  if (typeof value !== "string") {
    throw new Error("INVALID_STADISTICS_DISTRIBUTION_VALUE");
  }

  if (isKnownValue(value, knownValues)) {
    return { kind: "known", value };
  }

  return { kind: "unexpected", value };
}

function distributionIdentity<Known extends string>(
  key: DistributionKey<Known>
): string {
  switch (key.kind) {
    case "known":
      return `known:${key.value}`;
    case "unexpected":
      return `unexpected:${key.value}`;
    case "missing":
      return "missing";
  }
}

function buildDistribution<Known extends string>(
  rows: readonly unknown[],
  column: string,
  knownValues: readonly Known[]
): SnapshotDistribution<Known> {
  const buckets = new Map<string, DistributionBucket<Known>>();

  for (const row of rows) {
    const key = distributionKey(requireColumn(row, column), knownValues);
    const identity = distributionIdentity(key);
    const existing = buckets.get(identity);
    const count = requireCount((existing?.count ?? 0) + 1, column);

    buckets.set(identity, { key, count });
  }

  return { buckets: [...buckets.values()] };
}

function sumGeneratedQuantity(rows: readonly unknown[]): number {
  let total = 0;

  for (const row of rows) {
    const quantity = requireCount(
      requireColumn(row, "quantity_generated"),
      "quantity_generated"
    );
    total = requireCount(total + quantity, "quantity_generated_sum");
  }

  return total;
}

function countRows(rows: readonly unknown[], field: string): number {
  return requireCount(rows.length, field);
}

export const stadisticsRepository: StadisticsRepository = {
  async getOverview(
    workspaceId: string,
    userId: string,
    period: ReportingPeriod
  ): Promise<StadisticsReadModel> {
    const supabase = await createSupabaseServerClient();

    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", userId)
      .eq("workspace_id", workspaceId)
      .single();

    if (memberError || !member) {
      throw new Error("WORKSPACE_ACCESS_DENIED");
    }

    const [
      temporalLeadRows,
      temporalRunRows,
      temporalCampaignRows,
      snapshotLeadRows,
      snapshotCampaignRows,
    ] = await Promise.all([
      readAllRows((from, to) =>
        supabase
          .from("prospect_leads")
          .select("created_at")
          .eq("workspace_id", workspaceId)
          .gte("created_at", period.from)
          .lt("created_at", period.to)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to)
      ),
      readAllRows((from, to) =>
        supabase
          .from("lead_generation_runs")
          .select("created_at, quantity_generated")
          .eq("workspace_id", workspaceId)
          .gte("created_at", period.from)
          .lt("created_at", period.to)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to)
      ),
      readAllRows((from, to) =>
        supabase
          .from("campaigns")
          .select("created_at")
          .eq("workspace_id", workspaceId)
          .gte("created_at", period.from)
          .lt("created_at", period.to)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to)
      ),
      readAllRows((from, to) =>
        supabase
          .from("prospect_leads")
          .select("status, qualification")
          .eq("workspace_id", workspaceId)
          .order("status", { ascending: true, nullsFirst: true })
          .order("qualification", { ascending: true, nullsFirst: true })
          .order("id", { ascending: true })
          .range(from, to)
      ),
      readAllRows((from, to) =>
        supabase
          .from("campaigns")
          .select("status, channel")
          .eq("workspace_id", workspaceId)
          .order("status", { ascending: true, nullsFirst: true })
          .order("channel", { ascending: true, nullsFirst: true })
          .order("id", { ascending: true })
          .range(from, to)
      ),
    ]);

    const temporal: TemporalMetrics = {
      leadsCreated: countRows(temporalLeadRows, "leadsCreated"),
      generationRuns: countRows(temporalRunRows, "generationRuns"),
      leadsGenerated: sumGeneratedQuantity(temporalRunRows),
      campaignsCreated: countRows(temporalCampaignRows, "campaignsCreated"),
    };

    const snapshots: SnapshotDistributions = {
      leadsByStatus: buildDistribution(
        snapshotLeadRows,
        "status",
        leadStatuses
      ),
      leadsByQualification: buildDistribution(
        snapshotLeadRows,
        "qualification",
        leadQualifications
      ),
      campaignsByStatus: buildDistribution(
        snapshotCampaignRows,
        "status",
        campaignStatuses
      ),
      campaignsByChannel: buildDistribution(
        snapshotCampaignRows,
        "channel",
        campaignChannels
      ),
    };

    return { period, temporal, snapshots };
  },
};