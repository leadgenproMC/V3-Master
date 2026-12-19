import {
  LeadQualification,
} from "./lead.enums";

export type PersistenceQualification = "high" | "medium" | "low" | "pending";

const DOMAIN_TO_PERSISTENCE: Record<string, PersistenceQualification> = {
  [LeadQualification.HIGH_OPPORTUNITY]: "high",

  [LeadQualification.OPPORTUNITY]: "medium",

  [LeadQualification.REVIEW]: "pending",

  [LeadQualification.PENDING]: "pending",

  [LeadQualification.LOW]: "low",

  high: "high",

  medium: "medium",

  low: "low",
};

const PERSISTENCE_TO_DOMAIN: Record<string, LeadQualification> = {
  high: LeadQualification.HIGH_OPPORTUNITY,

  medium: LeadQualification.OPPORTUNITY,

  low: LeadQualification.LOW,

  pending: LeadQualification.PENDING,
};

export function toPersistenceQualification(
  qualification: unknown
): PersistenceQualification {
  const key = qualification == null ? null : String(qualification);

  if (key == null) {
    return "pending";
  }

  return DOMAIN_TO_PERSISTENCE[key] ?? "pending";
}

export function toDomainQualification(
  qualification: unknown
): LeadQualification {
  const key = qualification == null ? null : String(qualification);

  if (key == null) {
    return LeadQualification.PENDING;
  }

  return PERSISTENCE_TO_DOMAIN[key] ?? LeadQualification.PENDING;
}
