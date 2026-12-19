import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockGetServerContext = vi.fn();
const mockGetDictionary = vi.fn();
const mockRedirect = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/core/i18n/get-dictionary", () => ({
  getDictionary: mockGetDictionary,
}));

vi.mock("@/core/context/server-context", () => ({
  getServerContext: mockGetServerContext,
}));

vi.mock("@/features/credits/components/CreditsPageClient", () => ({
  default: "CreditsPageClient",
}));

describe("app/[locale]/workspace/[workspaceId]/credits/page.tsx", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("usuario sin sesión: denegado (UNAUTHENTICATED se propaga)", async () => {
    mockGetServerContext.mockRejectedValue(
      new Error("UNAUTHENTICATED"),
    );

    const { default: CreditsPage } = await import("./page.tsx");

    const params = Promise.resolve({
      locale: "es",
      workspaceId: "ws-1",
    });

    await expect(CreditsPage({ params })).rejects.toThrow(
      "UNAUTHENTICATED",
    );
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("usuario sin membresía en el workspace: error WORKSPACE_NOT_FOUND", async () => {
    mockGetServerContext.mockRejectedValue(
      new Error("WORKSPACE_NOT_FOUND"),
    );

    const { default: CreditsPage } = await import("./page.tsx");

    const params = Promise.resolve({
      locale: "es",
      workspaceId: "ws-1",
    });

    await expect(CreditsPage({ params })).rejects.toThrow(
      "WORKSPACE_NOT_FOUND",
    );
  });

  it("usuario miembro autorizado: renderiza CreditsPageClient con workspaceId del contexto", async () => {
    mockGetServerContext.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      role: "owner",
      requestId: "req-1",
    });
    mockGetDictionary.mockResolvedValue({
      credits: {},
      common: {},
    });

    const { default: CreditsPage } = await import("./page.tsx");

    const params = Promise.resolve({
      locale: "es",
      workspaceId: "ws-1",
    });

    const result = await CreditsPage({ params });

    expect(mockGetServerContext).toHaveBeenCalledWith("ws-1");
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  it("superadmin sin membresía: denegado (WORKSPACE_NOT_FOUND)", async () => {
    mockGetServerContext.mockRejectedValue(
      new Error("WORKSPACE_NOT_FOUND"),
    );

    const { default: CreditsPage } = await import("./page.tsx");

    const params = Promise.resolve({
      locale: "es",
      workspaceId: "ws-other",
    });

    await expect(CreditsPage({ params })).rejects.toThrow(
      "WORKSPACE_NOT_FOUND",
    );
  });
});
