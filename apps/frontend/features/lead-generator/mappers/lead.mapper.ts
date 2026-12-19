import type { DiscoveredLeadDTO } from "../dto/discovered-lead.dto";
import type {
  FinalizedLeadInput,
} from "../dto/finalize-lead-generation.dto";
import type {
  GeneratedLeadDTO,
} from "../dto/generated-lead.dto";

export function mapDiscoveredLeadToGenerated(
  lead: DiscoveredLeadDTO,
  niche: string
): GeneratedLeadDTO {
  return {
    companyName: lead.companyName,
    niche,
    location: lead.location ?? "",
    website: lead.website ?? "",
    email: lead.email ?? "",
    phone: lead.phone ?? "",
    name: lead.name,
    qualification: lead.qualification,
  };
}

export function mapDiscoveredLeadsToGenerated(
  leads: DiscoveredLeadDTO[],
  niche: string
): GeneratedLeadDTO[] {
  return leads.map((lead) =>
    mapDiscoveredLeadToGenerated(lead, niche)
  );
}

export function mapGeneratedLeadToFinalized(
  lead: GeneratedLeadDTO
): FinalizedLeadInput {
  return {
    companyName: lead.companyName,
    niche: lead.niche,
    location: lead.location,
    website: lead.website || undefined,
    email: lead.email || undefined,
    phone: lead.phone || undefined,
    name: lead.name || undefined,
    qualification: lead.qualification || undefined,
  };
}

export function mapGeneratedLeadsToFinalized(
  leads: GeneratedLeadDTO[]
): FinalizedLeadInput[] {
  return leads.map(mapGeneratedLeadToFinalized);
}
