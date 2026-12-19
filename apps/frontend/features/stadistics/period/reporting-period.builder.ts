import type { ReportingPeriod } from "../types/stadistics-overview.types";

export type ReportingPeriodPreset = "24h" | "7d" | "30d";

export interface CustomReportingPeriodInput {
  from: string;
  to: string;
}

const isoTimestampPattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|([+-])(\d{2}):(\d{2}))$/;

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

function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

function getPresetDuration(preset: ReportingPeriodPreset): number {
  switch (preset) {
    case "24h":
      return 24 * 60 * 60 * 1000;
    case "7d":
      return 7 * 24 * 60 * 60 * 1000;
    case "30d":
      return 30 * 24 * 60 * 60 * 1000;
    default:
      throw new RangeError("Invalid reporting period preset.");
  }
}

function getValidatedTimestamp(now: string): {
  timestamp: number;
  fractionalSeconds: string;
} {
  const match = isoTimestampPattern.exec(now);

  if (!match) {
    throw new RangeError("Invalid reporting period timestamp.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const fractionalSeconds = match[7] ?? "";
  const timezone = match[8];
  const offsetHours = Number(match[10] ?? 0);
  const offsetMinutes = Number(match[11] ?? 0);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month) ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    offsetHours > 23 ||
    offsetMinutes > 59
  ) {
    throw new RangeError("Invalid reporting period timestamp.");
  }

  const wholeSecondsTimestamp = Date.parse(
    `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}${timezone}`
  );

  if (!Number.isFinite(wholeSecondsTimestamp)) {
    throw new RangeError("Invalid reporting period timestamp.");
  }

  return {
    timestamp: wholeSecondsTimestamp,
    fractionalSeconds,
  };
}

export function buildReportingPeriodFromPreset(
  preset: ReportingPeriodPreset,
  now: string
): ReportingPeriod {
  const duration = getPresetDuration(preset);
  const { timestamp, fractionalSeconds } = getValidatedTimestamp(now);
  const end = new Date(timestamp).toISOString();
  const start = new Date(timestamp - duration).toISOString();

  if (fractionalSeconds.length === 0) {
    return { from: start, to: end };
  }

  return {
    from: start.replace(/\.000Z$/, `.${fractionalSeconds}Z`),
    to: end.replace(/\.000Z$/, `.${fractionalSeconds}Z`),
  };
}

export function buildReportingPeriodFromCustom(
  period: CustomReportingPeriodInput
): ReportingPeriod {
  if (
    !isValidCalendarDate(period.from) ||
    !isValidCalendarDate(period.to) ||
    period.from >= period.to
  ) {
    throw new RangeError("Invalid custom reporting period.");
  }

  return {
    from: `${period.from}T00:00:00.000Z`,
    to: `${period.to}T00:00:00.000Z`,
  };
}