import "server-only";

import type {
  AnalyzeRequest,
  AnalyzeResponse,
} from "../contracts/analyze.contract";

import { AIProvider } from "../providers/ai-provider";
import {
  getWorkspacePlanAndFeatures,
} from "@/core/billing/services/billing-entitlements.service";

import {
  getWorkspaceTenantInfo,
} from "@/core/tenant/services/tenant.service";

import { getUser } from "@/core/auth/server/get-user";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const AI_ENGINE_URL =
  process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000";

const AI_GENERATE_FEATURE = "ai.generate";

export class AIEngineError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, status: number, message?: string) {
    super(message || code);
    this.code = code;
    this.status = status;
    this.name = "AIEngineError";
  }
}

function getProvider(): AIProvider {
  return new HttpAIProvider();
}

class HttpAIProvider implements AIProvider {
  async analyze<TResult>(
    request: AnalyzeRequest,
    options?: { headers?: Record<string, string> }
  ): Promise<AnalyzeResponse<TResult>> {
    let response: Response;
    try {
      response = await fetch(
        `${AI_ENGINE_URL.replace(/\/$/, "")}/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...options?.headers,
          },
          body: JSON.stringify(request),
          cache: "no-store",
        }
      );
    } catch {
      throw new AIEngineError("AI_ENGINE_UNAVAILABLE", 502);
    }

    if (!response.ok) {
      const detail = await response.text();
      let errorCode: string;

      try {
        const parsed = JSON.parse(detail);
        if (parsed && typeof parsed === "object") {
          const detailField =
            (parsed as Record<string, unknown>).detail ||
            (parsed as Record<string, unknown>).error;
          if (typeof detailField === "string") {
            errorCode = detailField;
          } else {
            errorCode = "AI_ENGINE_UNAVAILABLE";
          }
        } else {
          errorCode = "AI_ENGINE_UNAVAILABLE";
        }
      } catch {
        errorCode = "AI_ENGINE_UNAVAILABLE";
      }

      throw new AIEngineError(errorCode, response.status);
    }

    return (await response.json()) as AnalyzeResponse<TResult>;
  }
}

async function assertAiGenerateEnabled(
  userId: string,
  workspaceId: string,
): Promise<void> {
  const { features } = await getWorkspacePlanAndFeatures(userId, workspaceId);

  if (
    !features.includes(
      AI_GENERATE_FEATURE as any,
    )
  ) {
    throw new Error("AI_FEATURE_NOT_ENABLED");
  }
}

async function assertMarketResearchEnabled(
  userId: string,
  workspaceId: string,
): Promise<void> {
  const { features } = await getWorkspacePlanAndFeatures(userId, workspaceId);

  if (!features.includes("markets.research")) {
    throw new Error("MARKET_RESEARCH_REQUIRED");
  }
}

export async function analyzeWithAIEngineServer<TResult>(
  request: AnalyzeRequest,
  options?: { headers?: Record<string, string> }
): Promise<AnalyzeResponse<TResult>> {
  const user = await getUser();

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session || !session.access_token) {
    throw new Error("UNAUTHENTICATED");
  }

  if (session.user.id !== user.id) {
    throw new Error("USER_IDENTITY_MISMATCH");
  }

  await assertAiGenerateEnabled(user.id, request.workspace_id);

  if (request.capability === "market_research") {
    await assertMarketResearchEnabled(user.id, request.workspace_id);
  }

  const tenantInfo =
    await getWorkspaceTenantInfo(request.workspace_id);

  const enrichedRequest: AnalyzeRequest = {
    ...request,
    tenant_type: tenantInfo.tenantType,
    owner_type: tenantInfo.ownerType,
    owner_id: tenantInfo.ownerId,
    messages: request.messages ?? [],
  };

  const headers: Record<string, string> = {
    ...(options?.headers ?? {}),
    Authorization: `Bearer ${session.access_token}`,
  };

  return getProvider().analyze(enrichedRequest, { headers });
}
