import { NextResponse } from "next/server";

import {
  getUser,
} from "@/core/auth/server/get-user";

import {
  getUserWorkspaces,
} from "@/core/tenant/services/tenant.service";

export async function GET() {
  try {
    const user =
      await getUser();

    if (!user) {
      return NextResponse.json(
        {
          error: "USER_NOT_AUTHENTICATED",
        },
        {
          status: 401,
        }
      );
    }

    const result = await getUserWorkspaces(user.id);

    return NextResponse.json({
      workspaces: result.workspaces,
      organizations: result.organizations,
      personalAccount: result.personalAccount,
    });
  } catch (error) {
    console.error("GET WORKSPACES ERROR:", error);

    return NextResponse.json(
      {
        error: "Failed to load workspaces",
      },
      {
        status: 500,
      }
    );
  }
}
