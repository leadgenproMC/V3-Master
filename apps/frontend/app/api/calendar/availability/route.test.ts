import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockGetAvailabilityRules = vi.fn();
const mockSupabaseFrom = vi.fn();
const mockSupabaseSelect = vi.fn();
const mockSupabaseEq = vi.fn();
const mockSupabaseEq2 = vi.fn();
const mockSupabaseMaybeSingle = vi.fn();

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/calendar/repositories/calendar-domain.repository", () => ({
  getAvailabilityRules: mockGetAvailabilityRules,
}));

vi.mock("@/features/calendar/contracts/calendar-domain.contracts", () => ({
  createAvailabilityRuleSchema: {
    safeParse: vi.fn(() => ({ success: true, data: {} })),
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(() => ({
    from: mockSupabaseFrom,
  })),
}));

describe("app/api/calendar/availability/route.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mockSupabaseFrom.mockReturnValue({
      select: mockSupabaseSelect,
    });
    mockSupabaseSelect.mockReturnValue({
      eq: mockSupabaseEq,
    });
    mockSupabaseEq.mockReturnValue({
      eq: mockSupabaseEq2,
    });
    mockSupabaseEq2.mockReturnValue({
      maybeSingle: mockSupabaseMaybeSingle,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("valida que el calendario pertenezca al workspace antes de consultar reglas", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockSupabaseMaybeSingle.mockResolvedValue({
      data: { id: "cal-1" },
      error: null,
    });
    mockGetAvailabilityRules.mockResolvedValue([]);

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/api/calendar/availability?workspaceId=ws-1&calendarId=cal-1"
    );

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetServerContext).toHaveBeenCalledWith("ws-1");
    expect(mockSupabaseFrom).toHaveBeenCalledWith("calendars");
    expect(mockSupabaseEq2).toHaveBeenCalledWith("workspace_id", "ws-1");
    expect(mockGetAvailabilityRules).toHaveBeenCalledWith("cal-1");
    expect(body.ok).toBe(true);
  });

  it("calendario de otro workspace: 404", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockSupabaseMaybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/api/calendar/availability?workspaceId=ws-1&calendarId=cal-otro"
    );

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("CALENDAR_NOT_FOUND");
    expect(mockGetAvailabilityRules).not.toHaveBeenCalled();
  });

  it("sin sesion: retorna 401", async () => {
    mockGetServerContext.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const { GET } = await import("./route.ts");

    const request = new Request(
      "http://localhost:3002/api/calendar/availability?calendarId=cal-1"
    );

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("UNAUTHENTICATED");
  });
});
