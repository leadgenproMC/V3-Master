import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";

import type { Lead } from "@/core/domain/lead";

import {
  toDomainQualification,
} from "@/core/domain/lead/lead.qualification-converter";

function mapLeadStatus(value: unknown): LeadStatus {
  switch (value) {
    case LeadStatus.NEW:
      return LeadStatus.NEW;

    case LeadStatus.CONTACTED:
      return LeadStatus.CONTACTED;

    case LeadStatus.QUALIFIED:
      return LeadStatus.QUALIFIED;

    case LeadStatus.WON:
      return LeadStatus.WON;

    case LeadStatus.LOST:
      return LeadStatus.LOST;

    default:
      throw new Error(
        `INVALID_LEAD_STATUS: ${String(value)}`
      );
  }
}

function mapLeadQualification(
  value: unknown
): LeadQualification {
  return toDomainQualification(value);
}

export function mapLeadFromDatabase(
  row: any
): Lead {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    niche: row.niche,
    companyName: row.company_name,
    location: row.location,
    website: row.website,
    email: row.email,
    phone: row.phone,
    status: mapLeadStatus(row.status),
    qualification: mapLeadQualification(
      row.qualification
    ),
    intelligence: null,
    createdAt: row.created_at,
  };
}
