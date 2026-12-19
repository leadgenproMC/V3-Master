import {
  getWorkspaceLeads,
} from "../repositories/leads.repository";

import type {
  LeadListQuery,
} from "../types/lead-list.types";

import type {
  Lead,
} from "@/core/domain/lead";

export async function getLeads(
  query: LeadListQuery & { userId: string },
): Promise<Lead[]> {
  return getWorkspaceLeads(query);
}
