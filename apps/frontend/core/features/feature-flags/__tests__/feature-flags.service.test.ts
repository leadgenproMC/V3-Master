import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspaceFeatureFlags } from "../feature-flags.service";

const mockedCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getWorkspaceFeatureFlags", () => {
  it("devuelve los flags de característica del workspace", async () => {
    const mockEq = vi.fn().mockResolvedValue({
      data: [{ feature_key: "dashboard.read", enabled: true }],
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });

    mockedCreateSupabaseServerClient.mockResolvedValue({
      from: mockFrom,
    } as any);

    const result = await getWorkspaceFeatureFlags("ws-1");

    expect(mockedCreateSupabaseServerClient).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith("workspace_feature_flags");
    expect(mockSelect).toHaveBeenCalledWith("feature_key, enabled");
    expect(mockEq).toHaveBeenCalledWith("workspace_id", "ws-1");
    expect(result).toEqual([{ feature_key: "dashboard.read", enabled: true }]);
  });

  it("lanza error cuando la consulta falla", async () => {
    const mockEq = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "DB_ERROR" },
    });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });

    mockedCreateSupabaseServerClient.mockResolvedValue({
      from: mockFrom,
    } as any);

    await expect(getWorkspaceFeatureFlags("ws-1")).rejects.toThrow("DB_ERROR");
  });

  it("devuelve array vacío cuando no hay datos", async () => {
    const mockEq = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });

    mockedCreateSupabaseServerClient.mockResolvedValue({
      from: mockFrom,
    } as any);

    const result = await getWorkspaceFeatureFlags("ws-1");

    expect(result).toEqual([]);
  });
});