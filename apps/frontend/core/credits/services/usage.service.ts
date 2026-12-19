import { reserveQuota } from "@/core/credits/repositories/usage.repository";

export class UsageService {

  static async reserveQuota(
    workspaceId: string,
    userId: string,
    resourceType: string,
    unitType: string,
    quantity: number,
    idempotencyKey: string,
    expiresInSeconds: number,
    sourceDomain: string | null,
    referenceId: string | null,
  ) {
    return reserveQuota(
      workspaceId,
      userId,
      resourceType,
      unitType,
      quantity,
      idempotencyKey,
      expiresInSeconds,
      sourceDomain,
      referenceId,
    );
  }

}
