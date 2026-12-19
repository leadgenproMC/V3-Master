import { NextResponse } from "next/server";
import { getServerContext, type ServerContext } from "@/core/context/server-context";
import { checkoutStatusRouteHandler } from "@/core/billing/services/checkout.service";

export async function GET(req: Request): Promise<NextResponse> {
  const context: ServerContext = await getServerContext();
  return checkoutStatusRouteHandler(context, req);
}
