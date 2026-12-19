import type { LeadFilters } from "./lead-filters.types";

export interface LeadListQuery {
  workspaceId: string;
  filters?: LeadFilters;
}
