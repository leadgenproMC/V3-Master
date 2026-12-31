import type { StadisticsRepository } from "../repositories/stadistics.repository";
import type { ReportingPeriod } from "../types/stadistics-overview.types";
import type { StadisticsReadModel } from "../types/stadistics-read-model.types";

type TimeZoneMode = "unspecified" | "explicit";

interface ParsedIsoEndpoint {
  seconds: number;
  fractionalSeconds: string;
  timeZoneMode: TimeZoneMode;
}

const isoEndpointPattern =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

export class InvalidReportingPeriodError extends Error {
  constructor() {
    super(
      "Invalid reporting period: expected ISO 8601 endpoints with an explicit timezone and from < to."
    );
    this.name = "InvalidReportingPeriodError";
  }
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function daysBeforeYear(year: number): number {
  const previousYear = year - 1;

  return (
    previousYear * 365 +
    Math.floor(previousYear / 4) -
    Math.floor(previousYear / 100) +
    Math.floor(previousYear / 400)
  );
}

function daysBeforeDate(year: number, month: number, day: number): number {
  let days = daysBeforeYear(year);

  for (let currentMonth = 1; currentMonth < month; currentMonth += 1) {
    days += daysInMonth(year, currentMonth);
  }

  return days + day - 1;
}

function parseIsoEndpoint(value: string): ParsedIsoEndpoint | null {
  const match = isoEndpointPattern.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4] ?? 0);
  const minute = Number(match[5] ?? 0);
  const second = Number(match[6] ?? 0);
  const fractionalSeconds = match[7] ?? "";
  const timeZone = match[8];

  if (!timeZone) {
    return null;
  }

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  let offsetSeconds = 0;

  if (timeZone && timeZone !== "Z") {
    const offsetMatch = /^([+-])(\d{2}):(\d{2})$/.exec(timeZone);

    if (!offsetMatch) {
      return null;
    }

    const offsetHours = Number(offsetMatch[2]);
    const offsetMinutes = Number(offsetMatch[3]);

    if (offsetHours > 23 || offsetMinutes > 59) {
      return null;
    }

    const offsetSign = offsetMatch[1] === "+" ? 1 : -1;
    offsetSeconds = offsetSign * (offsetHours * 3600 + offsetMinutes * 60);
  }

  return {
    seconds:
      daysBeforeDate(year, month, day) * 86400 +
      hour * 3600 +
      minute * 60 +
      second -
      offsetSeconds,
    fractionalSeconds,
    timeZoneMode: timeZone ? "explicit" : "unspecified",
  };
}

function isBefore(from: ParsedIsoEndpoint, to: ParsedIsoEndpoint): boolean {
  if (from.timeZoneMode !== to.timeZoneMode) {
    return false;
  }

  if (from.seconds !== to.seconds) {
    return from.seconds < to.seconds;
  }

  const precision = Math.max(
    from.fractionalSeconds.length,
    to.fractionalSeconds.length
  );

  return (
    from.fractionalSeconds.padEnd(precision, "0") <
    to.fractionalSeconds.padEnd(precision, "0")
  );
}

export function createStadisticsApplication(repository: StadisticsRepository) {
  return {
    getOverview(
      workspaceId: string,
      userId: string,
      period: ReportingPeriod
    ): Promise<StadisticsReadModel> {
      const from = parseIsoEndpoint(period.from);
      const to = parseIsoEndpoint(period.to);

      if (!from || !to || !isBefore(from, to)) {
        throw new InvalidReportingPeriodError();
      }

      return repository.getOverview(workspaceId, userId, period);
    },
  };
}