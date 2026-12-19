import type {
  LeadDiscoveryInput,
} from "../types/lead-discovery.types";

import type {
  DiscoveredLeadDTO,
} from "../dto/discovered-lead.dto";


export interface LeadDiscoveryProvider {

  discover(
    input: LeadDiscoveryInput
  ): Promise<DiscoveredLeadDTO[]>;

}
