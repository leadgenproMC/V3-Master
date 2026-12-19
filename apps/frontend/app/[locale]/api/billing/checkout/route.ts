import { NextResponse } from "next/server";
import { getServerContext, type ServerContext } from "@/core/context/server-context";
import { checkoutRouteHandler } from "@/core/billing/services/checkout.service";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ locale: string }> },
): Promise<NextResponse> {
  const { locale } = await params;
  const context: ServerContext = await getServerContext();
  return checkoutRouteHandler(context, req, locale);
}
