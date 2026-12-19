import { NextResponse } from "next/server";

export async function POST(req: Request) {
  return NextResponse.json(
    { error: "BANK_TRANSFER_CONFIRMATION_DISABLED" },
    { status: 503 }
  );
}
