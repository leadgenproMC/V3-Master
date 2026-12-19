export const config = {
};
export default async function promotionMonthly() {
  const baseUrl = process.env.LEADGENPRO_APP_URL?.replace(/\/+$/, "");
  const cronSecret = process.env.CRON_SECRET;
  if (!baseUrl || !cronSecret) {
    throw new Error(
      "Missing LEADGENPRO_APP_URL or CRON_SECRET environment variable"
    );
  }
  const endpoint = `${baseUrl}/api/credits/promotion-cron`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(25000),
  });
  const responseBody = await response.text();
  let result: {
    ok?: boolean;
    error?: string;
    promotionErrors?: unknown[];
  };
  try {
    result = JSON.parse(responseBody);
  } catch {
    throw new Error(
      `Promotion cron endpoint returned invalid JSON (HTTP ${response.status}): ${responseBody}`
    );
  }
  if (!response.ok || result.ok !== true) {
    throw new Error(
      `FIRST_99_2026 processing failed (HTTP ${response.status}): ${responseBody}`
    );
  }
  console.log(
    "FIRST_99_2026 periodic processing completed:",
    JSON.stringify(result)
  );
}
