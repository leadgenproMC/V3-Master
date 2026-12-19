import {
  getLeads,
} from "../services/get-leads.service";

import type {
  LeadListQuery,
} from "../types/lead-list.types";

import type {
  Lead,
} from "@/core/domain/lead";

export async function getLeadsApplication(
  query: LeadListQuery & { userId: string },
): Promise<Lead[]> {
  return getLeads(query);
}
