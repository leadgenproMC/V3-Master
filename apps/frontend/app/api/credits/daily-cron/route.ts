import { NextResponse } from "next/server";
import {
  DailyCreditScheduler,
} from "@/core/credits/services/daily-credit-scheduler.service";
async function handleCron(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || !authHeader) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  const providedToken = authHeader.replace(/^Bearer\s+/i, "");
  if (providedToken !== cronSecret) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  try {
    const result = await DailyCreditScheduler.runDailyGrants();
    return NextResponse.json(
      {
        ok: true,
        processed: result.processed,
        granted: result.granted,
        skipped: result.skipped,
        errors: result.errors,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DAILY_CRON_ERROR", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "UNKNOWN_ERROR",
      },
      { status: 500 }
    );
  }
}
export async function GET(request: Request) {
  return handleCron(request);
}
export async function POST(request: Request) {
  return handleCron(request);
}
