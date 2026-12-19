const CAMPAIGN_ERROR_STATUSES: Record<string, number> = {
  UNAUTHENTICATED: 401,
  USER_IDENTITY_MISMATCH: 403,
  CAMPAIGN_WRITE_FORBIDDEN: 403,
  WORKSPACE_NOT_FOUND: 404,
  WORKSPACE_AMBIGUOUS: 409,
};
const CAMPAIGN_ERROR_CODES = Object.keys(CAMPAIGN_ERROR_STATUSES);
export function campaignRouteErrorResponse(
  error: unknown,
  fallbackError: string,
  logLabel: string
): Response {
  console.error(logLabel, error);
  const errorObject =
    error !== null && typeof error === "object"
      ? (error as { message?: unknown; code?: unknown })
      : null;
  const message =
    typeof error === "string"
      ? error
      : typeof errorObject?.message === "string"
        ? errorObject.message
        : "";
  const databaseCode =
    typeof errorObject?.code === "string"
      ? errorObject.code
      : "";
  const knownCode = CAMPAIGN_ERROR_CODES.find(
    (candidate) =>
      databaseCode === candidate ||
      message.includes(candidate)
  );
  if (!knownCode) {
    return Response.json(
      {
        ok: false,
        error: fallbackError,
      },
      { status: 500 }
    );
  }
  return Response.json(
    {
      ok: false,
      error: knownCode,
    },
    { status: CAMPAIGN_ERROR_STATUSES[knownCode] }
  );
}
