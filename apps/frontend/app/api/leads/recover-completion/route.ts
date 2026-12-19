import { getServerContext } from "@/core/context/server-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECOVERABLE_REQUEST_ID =
  "bc96b4e3-d26f-436e-b8af-5831add356bb";
const RECOVERABLE_WORKSPACE_ID =
  "8befa2d3-f4f9-473f-a114-d43d4bf1d9e0";
export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("workspaceId" in body) ||
      !("requestId" in body)
    ) {
      return Response.json(
        { ok: false, error: "RECOVERY_REQUEST_INVALID" },
        { status: 400 },
      );
    }
    const { workspaceId, requestId } = body as {
      workspaceId: unknown;
      requestId: unknown;
    };
    if (
      typeof workspaceId !== "string" ||
      typeof requestId !== "string" ||
      !uuidRegex.test(workspaceId) ||
      !uuidRegex.test(requestId)
    ) {
      return Response.json(
        { ok: false, error: "RECOVERY_IDENTIFIERS_INVALID" },
        { status: 400 },
      );
    }
    // Esta primera recuperación queda restringida al caso autorizado.
    if (
      requestId !== RECOVERABLE_REQUEST_ID ||
      workspaceId !== RECOVERABLE_WORKSPACE_ID
    ) {
      return Response.json(
        { ok: false, error: "RECOVERY_TARGET_NOT_AUTHORIZED" },
        { status: 403 },
      );
    }
    const context = await getServerContext(workspaceId);
    const supabase = await createSupabaseServerClient();
    // Comprobar la solicitud con la identidad y el workspace autenticados.
    const { data: generationRequest, error: requestError } =
      await supabase
        .from("lead_generation_requests")
        .select("id, workspace_id, user_id, status")
        .eq("id", requestId)
        .eq("workspace_id", context.workspaceId)
        .eq("user_id", context.userId)
        .maybeSingle();
    if (requestError) {
      console.error("LEAD GENERATION RECOVERY LOOKUP ERROR:", requestError);
      return Response.json(
        { ok: false, error: "RECOVERY_REQUEST_LOOKUP_FAILED" },
        { status: 500 },
      );
    }
    if (!generationRequest) {
      return Response.json(
        { ok: false, error: "RECOVERY_REQUEST_NOT_FOUND_OR_FORBIDDEN" },
        { status: 404 },
      );
    }
    if (generationRequest.status !== "processing") {
      return Response.json(
        {
          ok: false,
          error: "RECOVERY_REQUEST_NOT_PROCESSING",
          status: generationRequest.status,
        },
        { status: 409 },
      );
    }
    // Única operación mutante: completar la solicitud con sus resultados existentes.
    const { data, error } = await supabase.rpc(
      "complete_lead_generation",
      {
        p_request_id: requestId,
        p_results: [],
      },
    );
    if (error) {
      console.error("COMPLETE LEAD GENERATION RPC ERROR:", error);
      return Response.json(
        { ok: false, error: "LEAD_GENERATION_COMPLETION_FAILED" },
        { status: 500 },
      );
    }
    return Response.json({
      ok: true,
      requestId,
      result: data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status =
      message === "UNAUTHENTICATED"
        ? 401
        : message === "WORKSPACE_ACCESS_DENIED"
          ? 403
          : 500;
    console.error("LEAD GENERATION RECOVERY ERROR:", error);
    return Response.json(
      {
        ok: false,
        error:
          status === 401
            ? "UNAUTHENTICATED"
            : status === 403
              ? "WORKSPACE_ACCESS_DENIED"
              : "LEAD_GENERATION_RECOVERY_FAILED",
      },
      { status },
    );
  }
}
