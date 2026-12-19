import { createHash } from "node:crypto";
import type { StartMarketResearchInput } from "../contracts/market-research.schema";

export const MARKET_RESEARCH_NORMALIZATION_VERSION = 1;

function normalizeText(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/gu, " ");
}

export function normalizeMarketResearchInput(
  input: StartMarketResearchInput,
) {
  const normalized = {
    query: normalizeText(input.query),
    sector: normalizeText(input.sector),
    geography: normalizeText(input.geography),
    objective: input.objective,
  };
  if (
    normalized.query.length < 8 || normalized.query.length > 1200 ||
    normalized.sector.length === 0 || normalized.sector.length > 160 ||
    normalized.geography.length === 0 || normalized.geography.length > 160
  ) {
    throw new Error("MARKET_RESEARCH_REQUEST_INVALID");
  }
  const fingerprintPayload = JSON.stringify([
    normalized.query.toLowerCase(),
    normalized.sector.toLowerCase(),
    normalized.geography.toLowerCase(),
    normalized.objective,
  ]);

  return {
    ...normalized,
    normalizationVersion: MARKET_RESEARCH_NORMALIZATION_VERSION,
    fingerprint: createHash("sha256").update(fingerprintPayload).digest("hex"),
  };
}
