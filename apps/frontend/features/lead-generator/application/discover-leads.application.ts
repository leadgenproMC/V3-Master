import {
  LeadDiscoveryService,
} from "../services/lead-discovery.service";

import type {
  LeadDiscoveryInput,
} from "../types/lead-discovery.types";

import type {
  DiscoveredLeadDTO,
} from "../dto/discovered-lead.dto";


export async function discoverLeads(
  input: LeadDiscoveryInput
): Promise<DiscoveredLeadDTO[]> {

  const service =
    new LeadDiscoveryService();


  return service.discover(
    input
  );

}
