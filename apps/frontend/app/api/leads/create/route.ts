import { getServerContext } from "@/core/context/server-context";
import { generateLeadsApplication } from "@/features/lead-generator/application";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_KEY_LENGTH = 256;

export async function POST(
  req: Request
) {
  try {
    const idempotencyKey =
      req.headers.get("Idempotency-Key") ?? undefined;

    if (!idempotencyKey) {
      return Response.json(
        {
          ok: false,
          error: "MISSING_IDEMPOTENCY_KEY",
        },
        {
          status: 400,
        }
      );
    }

    if (idempotencyKey.length > MAX_KEY_LENGTH) {
      return Response.json(
        {
          ok: false,
          error: "INVALID_IDEMPOTENCY_KEY_LENGTH",
        },
        {
          status: 400,
        }
      );
    }
    if (!UUID_REGEX.test(idempotencyKey)) {
      return Response.json(
        {
          ok: false,
          error: "INVALID_IDEMPOTENCY_KEY_FORMAT",
        },
        {
          status: 400,
        }
      );
    }

    const context =
      await getServerContext(
        undefined,
        idempotencyKey,
      );

    const body =
      await req.json();

    const result =
      await generateLeadsApplication(
        context,
        body
      );

    return Response.json({
      ok: true,
      workspaceId:
        context.workspaceId,
      userId:
        context.userId,
      total:
        result.leads.length,
      chargeableCount:
        result.chargeableCount,
      creditsUsed:
        result.creditsUsed,
      remainingCredits:
        result.remainingCredits,
      status:
        result.status,
      leads:
        result.leads,
    });
  } catch (error) {
    console.error(error);

    const errorMessage =
      error instanceof Error
        ? error.message
        : typeof error === "object" &&
            error !== null &&
            "message" in error &&
            typeof error.message === "string"
          ? error.message
          : "UNKNOWN_ERROR";

    if (errorMessage === "OPERATION_ALREADY_SETTLED" || errorMessage === "OPERATION_ALREADY_REFUNDED") {
      return Response.json(
        {
          ok: false,
          error: errorMessage,
        },
        {
          status: 409,
        }
      );
    }

    return Response.json(
      {
        ok: false,
        error: errorMessage,
      },
      {
        status: 500,
      }
    );
  }
}
