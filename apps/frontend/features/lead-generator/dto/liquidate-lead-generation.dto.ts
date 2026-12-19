export interface LiquidateLeadGenerationInput {
  operationId: string;
  userId: string;
  workspaceId: string;
  leadsDelivered: number;
}

export interface LiquidateLeadGenerationResult {
  liquidationId: string;
  operationId: string;
  provisionalDebit: number;
  creditsDelivered: number;
  creditsFinal: number;
  refundAmount: number;
  personalRefunded: number;
  workspaceRefunded: number;
  organizationRefunded: number;
  status: "completed";
}
