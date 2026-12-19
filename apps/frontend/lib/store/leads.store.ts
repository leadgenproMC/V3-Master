import { create } from "zustand";

import {
  Lead,
  LeadStatus,
} from "@/core/domain/lead";

type LeadStore = {
  leads: Lead[];

  setLeads: (leads: Lead[]) => void;

  addLead: (lead: Lead) => void;

  moveLead: (
    id: string,
    status: LeadStatus
  ) => void;

  clear: () => void;
};

export const useLeadStore = create<LeadStore>((set) => ({

  leads: [],

  setLeads: (leads) =>
    set({
      leads,
    }),

  addLead: (lead) =>
    set((state) => ({
      leads: [...state.leads, lead],
    })),

  moveLead: (id, status) =>
    set((state) => ({
      leads: state.leads.map((lead) =>
        lead.id === id
          ? { ...lead, status }
          : lead
      ),
    })),

  clear: () =>
    set({
      leads: [],
    }),

}));