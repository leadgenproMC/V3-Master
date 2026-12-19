export interface FinalizedLeadInput {
  niche: string;
  companyName: string;
  location: string;
  website?: string;
  email?: string;
  phone?: string;
  name?: string;
  qualification?: string;
}

export interface FinalizeLeadGenerationInput {
  workspaceId: string;
  userId: string;
  tenantId: string;
  niche: string;
  location: string;
  quantityRequested: number;
  leads: FinalizedLeadInput[];
  idempotencyKey?: string;
  operationId?: string;
  prepaid?: boolean;
}

export interface FinalizeLeadGenerationResult {
  runId: string;
  quantityRequested: number;
  quantityGenerated: number;
  creditsUsed: number;
  remainingCredits: number;
  status: "completed";
}
