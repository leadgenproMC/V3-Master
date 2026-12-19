/**
 * Calcular la fecha local (YYYY-MM-DD) para una zona horaria dada,
 * basada en el momento actual.
 *
 * Usa Intl.DateTimeFormat con locale 'sv-SE' para obtener el formato
 * ISO 8601 sin depender de la zona horaria del servidor ni del proceso.
 *
 * @param timezone - Zona horaria IANA (ej. 'Europe/Madrid', 'America/New_York')
 * @returns Fecha local en formato YYYY-MM-DD
 */
export function localDateForTimezone(timezone: string): string {

  const now = new Date();

  const formatter =
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });

  const parts = formatter.formatToParts(now);

  const year =
    parts.find((part) => part.type === "year")?.value ?? "";

  const month =
    parts.find((part) => part.type === "month")?.value ?? "";

  const day =
    parts.find((part) => part.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;

}

/**
 * Calcula la fecha local (YYYY-MM-DD) en una zona horaria, desplazada
 * `daysOffset` días respecto al momento actual. Se usa para calcular la
 * próxima fecha de concesión diaria (mañana) en la zona horaria del usuario.
 *
 * @param timezone - Zona horaria IANA (ej. 'Europe/Madrid')
 * @param daysOffset - Días a desplazar (ej. 1 = mañana)
 * @returns Fecha local en formato YYYY-MM-DD
 */
function wallTimeToUtc(
  timezone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {

  const targetLocal = Date.UTC(year, month - 1, day, hour, minute);
  let offset = 0;

  for (let i = 0; i < 2; i++) {
    const instant = new Date(targetLocal - offset);
    const parts =
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(instant);

    const get = (type: string): number =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);

    const local = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
    );

    offset = local - instant.getTime();
  }

  return new Date(targetLocal - offset);
}

export function dayBoundsInTimezone(
  timezone: string,
  date: string,
): { start: Date; end: Date } {

  const [year, month, day] = date.split("-").map((part) => Number(part));

  const start = wallTimeToUtc(timezone, year, month, day, 0, 0);

  const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
  const end = wallTimeToUtc(
    timezone,
    nextDay.getUTCFullYear(),
    nextDay.getUTCMonth() + 1,
    nextDay.getUTCDate(),
    0,
    0,
  );

  return { start, end };
}

export function localDateForTimezoneInDays(
  timezone: string,
  daysOffset: number,
): string {

  const today = localDateForTimezone(timezone);
  const [year, month, day] = today.split("-").map((part) => Number(part));
  const shifted = new Date(Date.UTC(year, month - 1, day + daysOffset, 12));

  const parts =
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(shifted);

  const get = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}
