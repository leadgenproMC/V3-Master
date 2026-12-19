import { getServerContext } from "@/core/context/server-context";
import { CreditService } from "@/core/credits/services/credit.service";
import { getUser } from "@/core/auth/server/get-user";

export async function POST() {
  const context =
    await getServerContext();

  const user =
    await getUser();

  if (!user) {
    return Response.json(
      { ok: false, error: "USER_NOT_FOUND" },
      { status: 404 },
    );
  }

  const newBalance =
    await CreditService.grantDailyCredits(user.id);

  return Response.json({
    balance: newBalance,
    granted: true,
  });
}
