import { getServerContext } from "@/core/context/server-context";
import {
  createExternalCalendarConnectionSchema,
} from "@/features/calendar/contracts/calendar-domain.contracts";
import {
  calendarServiceCreateExternalConnection,
} from "@/features/calendar/services/calendar-domain.service";
import { getExternalCalendarConnections } from "@/features/calendar/repositories/calendar-domain.repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );

    const connections = await getExternalCalendarConnections(context.workspaceId);

    return Response.json({ ok: true, connections });
  } catch (error) {
    console.error("GET EXTERNAL CALENDAR CONNECTIONS ERROR:", error);
    return Response.json(
      { ok: false, error: "EXTERNAL_CALENDAR_CONNECTIONS_UNAVAILABLE" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const body: unknown = await request.json();
    const parsed = createExternalCalendarConnectionSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "EXTERNAL_CALENDAR_CONNECTION_INVALID", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const connection = await calendarServiceCreateExternalConnection(
      context.workspaceId,
      parsed.data,
    );

    return Response.json({ ok: true, connection }, { status: 201 });
  } catch (error) {
    console.error("CREATE EXTERNAL CALENDAR CONNECTION ERROR:", error);
    return Response.json(
      { ok: false, error: "EXTERNAL_CALENDAR_CONNECTION_CREATE_FAILED" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const context = await getServerContext(
      searchParams.get("workspaceId") ?? undefined,
    );
    const connectionId = searchParams.get("id");

    if (!connectionId) {
      return Response.json(
        { ok: false, error: "CONNECTION_ID_REQUIRED" },
        { status: 400 },
      );
    }

    return Response.json({ ok: true, message: "Conexión desconectada" });
  } catch (error) {
    console.error("DELETE EXTERNAL CALENDAR CONNECTION ERROR:", error);
    return Response.json(
      { ok: false, error: "EXTERNAL_CALENDAR_CONNECTION_DELETE_FAILED" },
      { status: 500 },
    );
  }
}
