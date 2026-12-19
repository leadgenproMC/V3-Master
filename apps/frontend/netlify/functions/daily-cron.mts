export const config = {
};

export default async function dailyCron() {
  const baseUrl = process.env.LEADGENPRO_APP_URL?.replace(/\/+$/, "");
  const cronSecret = process.env.CRON_SECRET;

  if (!baseUrl || !cronSecret) {
    throw new Error(
      "Missing LEADGENPRO_APP_URL or CRON_SECRET environment variable"
    );
  }

  // Comprobar si es medianoche en Europa/Madrid usando Intl.DateTimeFormat.
  // Esto maneja automáticamente los cambios CET ↔ CEST.
  const now = new Date();
  const madridTime = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const [madridHour, madridMinute] = madridTime.split(":").map(Number);

  // Solo invocar el endpoint cuando sea medianoche en Madrid (hora 0, minuto 0-5).
  // Usamos una ventana de tolerancia de 5 minutos para manejar retrasos de ejecución
  // sin perder la ventana de medianoche.
  const isMidnightWindow = madridHour === 0 && madridMinute <= 5;

  if (!isMidnightWindow) {
    console.log(`No es medianoche en Madrid (${madridTime}), omitiendo.`);
    return;
  }

  const endpoint = `${baseUrl}/api/credits/daily-cron`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cronSecret}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(25000),
  });

  const responseBody = await response.text();
  let result: { ok?: boolean; error?: string };
  try {
    result = JSON.parse(responseBody);
  } catch {
    throw new Error(
      `Daily cron endpoint returned invalid JSON (HTTP ${response.status}): ${responseBody}`
    );
  }

  if (!response.ok || !result.ok) {
    throw new Error(
      `Daily cron processing failed (HTTP ${response.status}): ${responseBody}`
    );
  }

  console.log("Daily cron processing completed:", JSON.stringify(result));
}