import { campaignRouteErrorResponse } from "@/features/campaigns/http/campaign-route-error";
describe("campaignRouteErrorResponse", () => {
  test.each([
    ["UNAUTHENTICATED", 401],
    ["USER_IDENTITY_MISMATCH", 403],
    ["CAMPAIGN_WRITE_FORBIDDEN", 403],
    ["WORKSPACE_NOT_FOUND", 404],
    ["WORKSPACE_AMBIGUOUS", 409],
  ])("mapea %s al estado HTTP %i", async (code, expectedStatus) => {
    const response = campaignRouteErrorResponse(
      new Error(code),
      "INTERNAL_ERROR",
      "CAMPAIGN TEST"
    );
    expect(response.status).toBe(expectedStatus);
    const body = await response.json();
    expect(body).toEqual({
      ok: false,
      error: code,
    });
  });
  test("reconoce códigos devueltos en el campo code", async () => {
    const response = campaignRouteErrorResponse(
      { code: "CAMPAIGN_WRITE_FORBIDDEN", message: "permission denied" },
      "INTERNAL_ERROR",
      "CAMPAIGN TEST"
    );
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe("CAMPAIGN_WRITE_FORBIDDEN");
  });
  test("no expone detalles internos de errores desconocidos", async () => {
    const response = campaignRouteErrorResponse(
      new Error("internal database detail"),
      "ERROR_UPDATING_CAMPAIGN",
      "CAMPAIGN TEST"
    );
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({
      ok: false,
      error: "ERROR_UPDATING_CAMPAIGN",
    });
  });
});
