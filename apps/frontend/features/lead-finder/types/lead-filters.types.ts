import type {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";

export interface LeadFilters {
  search?: string;
  qualification?: LeadQualification;
  status?: LeadStatus;
}
