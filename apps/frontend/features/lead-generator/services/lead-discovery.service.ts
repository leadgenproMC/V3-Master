import type {
  LeadDiscoveryInput,
} from "../types/lead-discovery.types";

import type {
  DiscoveredLeadDTO,
} from "../dto/discovered-lead.dto";

import {
  getLeadDiscoveryProvider,
} from "../providers/lead-discovery.factory";


export class LeadDiscoveryService {

  private provider =
    getLeadDiscoveryProvider();


  async discover(
    input: LeadDiscoveryInput
  ): Promise<DiscoveredLeadDTO[]> {

    return this.provider.discover(
      input
    );

  }

}
