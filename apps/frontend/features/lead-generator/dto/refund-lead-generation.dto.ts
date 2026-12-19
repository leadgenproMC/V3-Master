export interface RefundLeadGenerationCreditsInput {
  operationId: string;
  userId: string;
  reason?: string;
}

export interface RefundLeadGenerationCreditsResult {
  refundId: string;
  operationId: string;
  totalRefunded: number;
  personalRefunded: number;
  workspaceRefunded: number;
  organizationRefunded: number;
  status: "completed";
}
