// ============================================================
// LeadGenPro V3 - Shared: Lead Types
// TypeScript types for lead domain
// ============================================================

export interface Lead {
  id: string;
  companyName: string;
  qualification: "high" | "medium" | "low" | "pending";
  status: "delivered" | "failed";
  niche?: string;
  location?: string;
  website?: string;
  email?: string;
  phone?: string;
  name?: string;
  createdAt: string;
}

export interface DiscoveredLead {
  companyName: string;
  qualification: "high" | "medium" | "low" | "pending";
  status?: "delivered" | "failed";
}

export interface GenerateLeadsRequest {
  niche: string;
  location: string;
  quantity: number;
}

export interface GenerateLeadsResponse {
  ok: boolean;
  total: number;
  leads: Lead[];
}

export interface LeadGenerationRequest {
  id: string;
  organizationId: string;
  workspaceId: string;
  userId: string;
  campaignId?: string;
  creditsRequested: number;
  idempotencyKey: string;
  status: "pending" | "processing" | "completed" | "failed";
  createdAt: string;
  completedAt?: string;
}
