import { getServerContext } from "@/core/context/server-context";
import { CreditService } from "@/core/credits/services/credit.service";


export async function GET() {

  const context =
    await getServerContext();


  const credits =
    await CreditService.getCredits(
      context.workspaceId,
      context.userId
    );


  return Response.json({
    balance: credits.balance,
  });

}
