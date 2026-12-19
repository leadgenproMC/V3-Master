import {
  LeadQualification,
  LeadStatus,
} from "./lead.enums";

import type {
  LeadIntelligence,
} from "./lead.intelligence";

export interface Lead {
  id: string;
  workspaceId: string;
  niche: string;
  companyName: string | null;
  location: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;

  status: LeadStatus;
  qualification: LeadQualification;

  intelligence: LeadIntelligence | null;

  createdAt: string;
}
