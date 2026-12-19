import { NextResponse } from "next/server";
import {
  DailyCreditScheduler,
} from "@/core/credits/services/daily-credit-scheduler.service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || !authHeader) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  const bearerMatch = authHeader.match(/^Bearer\s+(\S+)$/i);
  const providedToken = bearerMatch?.[1];
  if (!providedToken || providedToken !== cronSecret) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const result = await DailyCreditScheduler.runPromotionGrants();
    return NextResponse.json(
      {
        ok: result.errors.length === 0,
        promotionProcessed: result.processed,
        promotionRpcSucceeded: result.rpcSucceeded,
        promotionErrors: result.errors,
      },
      {
        status: result.errors.length > 0 ? 500 : 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("PROMOTION_CRON_ERROR", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error
          ? error.message
          : "UNKNOWN_ERROR",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
