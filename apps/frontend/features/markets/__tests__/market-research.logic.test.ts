import { test } from "node:test";
import assert from "node:assert/strict";

import {
  marketResearchStatusSchema,
  startMarketResearchSchema,
  marketResearchSourceSchema,
  marketAnalysisResultSchema,
} from "../contracts/market-research.schema.ts";

import {
  normalizeMarketResearchInput,
  MARKET_RESEARCH_NORMALIZATION_VERSION,
} from "../services/normalize-market-research.service.ts";

const validIdempotencyKey = "123e4567-e89b-12d3-a456-426614174000";

test("marketResearchStatusSchema accepts every documented status", () => {
  for (const status of [
    "queued",
    "running",
    "partial",
    "completed",
    "failed",
    "cancelled",
  ]) {
    assert.equal(marketResearchStatusSchema.safeParse(status).success, true);
  }
});

test("marketResearchStatusSchema rejects an unknown status", () => {
  assert.equal(marketResearchStatusSchema.safeParse("pending").success, false);
});

test("startMarketResearchSchema accepts a valid request", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "Analyze the B2B SaaS market in Spain",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape",
    idempotencyKey: validIdempotencyKey,
  });
  assert.equal(result.success, true);
});

test("startMarketResearchSchema rejects a query shorter than 8 characters", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "short",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape",
    idempotencyKey: validIdempotencyKey,
  });
  assert.equal(result.success, false);
});

test("startMarketResearchSchema rejects a query longer than 1200 characters", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "a".repeat(1201),
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape",
    idempotencyKey: validIdempotencyKey,
  });
  assert.equal(result.success, false);
});

test("startMarketResearchSchema rejects an invalid objective", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "Analyze the B2B SaaS market in Spain",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "unknown-objective",
    idempotencyKey: validIdempotencyKey,
  });
  assert.equal(result.success, false);
});

test("startMarketResearchSchema rejects an invalid idempotency key", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "Analyze the B2B SaaS market in Spain",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape",
    idempotencyKey: "not-a-uuid",
  });
  assert.equal(result.success, false);
});

test("startMarketResearchSchema rejects extra fields", () => {
  const result = startMarketResearchSchema.safeParse({
    query: "Analyze the B2B SaaS market in Spain",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape",
    idempotencyKey: validIdempotencyKey,
    extra: "field",
  });
  assert.equal(result.success, false);
});

test("marketResearchSourceSchema accepts a valid source", () => {
  const result = marketResearchSourceSchema.safeParse({
    id: "123e4567-e89b-12d3-a456-426614174000",
    research_id: "123e4567-e89b-12d3-a456-426614174001",
    source_url: "https://example.com/source",
    title: "Example source",
    publisher: "example.com",
    source_type: "web",
    published_at: null,
    excerpt: "A".repeat(80),
    retrieved_at: "2026-01-01T00:00:00.000Z",
  });
  assert.equal(result.success, true);
});

test("marketResearchSourceSchema rejects an invalid source URL", () => {
  const result = marketResearchSourceSchema.safeParse({
    id: "123e4567-e89b-12d3-a456-426614174000",
    research_id: "123e4567-e89b-12d3-a456-426614174001",
    source_url: "not-a-url",
    title: "Example source",
    publisher: "example.com",
    source_type: "web",
    published_at: null,
    excerpt: "A".repeat(80),
    retrieved_at: "2026-01-01T00:00:00.000Z",
  });
  assert.equal(result.success, false);
});

test("marketAnalysisResultSchema requires evidence for each finding", () => {
  const result = marketAnalysisResultSchema.safeParse({
    executive_summary: "Summary",
    market_definition: "Definition",
    findings: [
      {
        claim: "Claim",
        evidence: [],
      },
    ],
    competitor_archetypes: [],
    opportunities: [],
    risks: [],
    trends_to_validate: [],
    assumptions: [],
    questions_to_validate: [],
  });
  assert.equal(result.success, false);
});

test("normalizeMarketResearchInput normalizes whitespace and text", () => {
  const normalized = normalizeMarketResearchInput({
    query: "  Analyze   the B2B SaaS market in Spain  ",
    sector: "  B2B SaaS  ",
    geography: "  Spain  ",
    objective: "competitive-landscape",
    idempotencyKey: validIdempotencyKey,
  });
  assert.equal(normalized.query, "Analyze the B2B SaaS market in Spain");
  assert.equal(normalized.sector, "B2B SaaS");
  assert.equal(normalized.geography, "Spain");
  assert.equal(normalized.normalizationVersion, MARKET_RESEARCH_NORMALIZATION_VERSION);
});

test("normalizeMarketResearchInput is deterministic", () => {
  const input = {
    query: "Analyze the B2B SaaS market in Spain",
    sector: "B2B SaaS",
    geography: "Spain",
    objective: "competitive-landscape" as const,
    idempotencyKey: validIdempotencyKey,
  };
  const first = normalizeMarketResearchInput(input);
  const second = normalizeMarketResearchInput(input);
  assert.deepEqual(first, second);
});

test("normalizeMarketResearchInput throws for invalid normalized input", () => {
  assert.throws(() => {
    normalizeMarketResearchInput({
      query: "short",
      sector: "B2B SaaS",
      geography: "Spain",
      objective: "competitive-landscape",
      idempotencyKey: validIdempotencyKey,
    });
  }, /MARKET_RESEARCH_REQUEST_INVALID/);
});
