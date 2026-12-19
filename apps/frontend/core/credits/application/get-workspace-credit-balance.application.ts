import { CreditService } from "@/core/credits/services/credit.service";

export async function getWorkspaceCreditBalanceApplication(
  workspaceId: string,
  userId: string,
): Promise<number | null> {
  const credits = await CreditService.getCredits(workspaceId, userId);

  if (!credits) {
    return null;
  }

  const balance: unknown = credits?.balance;

  if (balance === null || balance === undefined) {
    return null;
  }

  if (typeof balance !== "number" || !Number.isSafeInteger(balance) || balance < 0) {
    throw new Error("WORKSPACE_CREDIT_BALANCE_INVALID");
  }

  return balance;
}
