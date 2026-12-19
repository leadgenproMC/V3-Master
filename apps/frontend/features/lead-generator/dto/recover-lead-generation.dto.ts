export interface RecoverLeadGenerationInput {
  operationId: string;
  userId: string;
}

export interface RecoverLeadGenerationResult {
  operationId: string;
  operationStatus: string;
  debitExists: boolean;
  debitAmount: number;
  resultsExist: boolean;
  resultsCount: number;
  actionTaken: string;
  status: string;
}
