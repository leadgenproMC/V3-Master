import type {
  ProspectEvidence,
} from "../contracts/prospect-analysis.contract";

export interface ProspectEvidenceSource {
  companyName: string;
  niche: string;
  location: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  qualification?: string | null;
}

export function buildProspectEvidence(
  prospect: ProspectEvidenceSource,
  source: string
): ProspectEvidence[] {
  const evidence: ProspectEvidence[] = [
    {
      id: "company_name",
      type: "fact",
      source,
      value: prospect.companyName,
      evidence_key: "company_name",
    },
    {
      id: "niche",
      type: "fact",
      source,
      value: prospect.niche,
      evidence_key: "niche",
    },
    {
      id: "location",
      type: "fact",
      source,
      value: prospect.location,
      evidence_key: "location",
    },
  ];

  const optionalEvidence = [
    ["website", prospect.website],
    ["email", prospect.email],
    ["phone", prospect.phone],
    ["qualification", prospect.qualification],
  ] as const;

  for (const [evidenceKey, value] of optionalEvidence) {
    if (!value) {
      continue;
    }

    evidence.push({
      id: evidenceKey,
      type: "fact",
      source,
      value,
      evidence_key: evidenceKey,
    });
  }

  return evidence;
}
