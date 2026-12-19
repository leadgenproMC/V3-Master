export interface ConfirmTechnicalFailureAndRefundInput {
  operationId: string;
  userId: string;
  reason?: string;
}

export interface ConfirmTechnicalFailureAndRefundResult {
  refundId: string;
  operationId: string;
  totalRefunded: number;
  personalRefunded: number;
  workspaceRefunded: number;
  organizationRefunded: number;
  status: "completed";
}
