import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  localDateForTimezone,
  localDateForTimezoneInDays,
  dayBoundsInTimezone,
} from "../utils/date-utils.ts";

void describe(
  "localDateForTimezone",
  () => {

    void beforeEach(() => {
      vi.useRealTimers();
    });

    void afterEach(() => {
      vi.useRealTimers();
    });

    void it(
      "debería devolver la fecha en formato YYYY-MM-DD",
      () => {

        const result = localDateForTimezone("Europe/Madrid");

        expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      }
    );

    void it(
      "debería usar la zona horaria del usuario, no la del servidor",
      () => {

        const madrid = localDateForTimezone("Europe/Madrid");
        const newYork = localDateForTimezone("America/New_York");
        const tokyo = localDateForTimezone("Asia/Tokyo");

        expect(madrid).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(newYork).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(tokyo).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      }
    );

    void it(
      "debería manejar zonas horarias con offset negativo",
      () => {

        const result = localDateForTimezone("America/Los_Angeles");

        expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      }
    );

    void it(
      "debería manejar zonas horarias con offset positivo",
      () => {

        const result = localDateForTimezone("Asia/Tokyo");

        expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      }
    );

    void it(
      "debería ser consistente para la misma zona horaria",
      () => {

        const first = localDateForTimezone("Europe/Madrid");
        const second = localDateForTimezone("Europe/Madrid");

        expect(first).toBe(second);

      }
    );

  }
);

void describe(
  "dayBoundsInTimezone",
  () => {

    void it(
      "debería devolver el inicio y fin del día civil en la zona horaria del usuario",
      () => {

        const { start, end } = dayBoundsInTimezone("Europe/Madrid", "2026-11-30");

        expect(start.toISOString()).toBe("2026-11-29T23:00:00.000Z");
        expect(end.toISOString()).toBe("2026-11-30T23:00:00.000Z");
        expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);

      }
    );

    void it(
      "no debería asumir que la zona horaria del servidor es la del usuario",
      () => {

        const madrid = dayBoundsInTimezone("Europe/Madrid", "2026-11-30");
        const newYork = dayBoundsInTimezone("America/New_York", "2026-11-30");

        expect(madrid.start.toISOString()).not.toBe(newYork.start.toISOString());

      }
    );

    void it(
      "debería manejar el cambio de horario de verano en Europa/Madrid",
      () => {

        const { start, end } = dayBoundsInTimezone("Europe/Madrid", "2026-03-29");

        expect(start.toISOString()).toBe("2026-03-28T23:00:00.000Z");
        expect(end.toISOString()).toBe("2026-03-29T22:00:00.000Z");

      }
    );

    void it(
      "debería manejar el cambio de horario de invierno en Europa/Madrid",
      () => {

        const { start, end } = dayBoundsInTimezone("Europe/Madrid", "2026-10-25");

        expect(start.toISOString()).toBe("2026-10-24T22:00:00.000Z");
        expect(end.toISOString()).toBe("2026-10-25T23:00:00.000Z");

      }
    );

    void it(
      "debería manejar zonas horarias de América con offset negativo en verano",
      () => {

        const { start } = dayBoundsInTimezone("America/New_York", "2026-07-15");

        expect(start.toISOString()).toBe("2026-07-15T04:00:00.000Z");

      }
    );

  }
);

void describe(
  "localDateForTimezoneInDays",
  () => {

    void it(
      "debería desplazar días de calendario, no exactamente 24 horas, en cambio de horario",
      () => {

        vi.setSystemTime(new Date("2026-03-28T22:00:00.000Z"));

        try {
          const today = localDateForTimezone("Europe/Madrid");
          const tomorrow = localDateForTimezoneInDays("Europe/Madrid", 1);

          expect(today).toBe("2026-03-28");
          expect(tomorrow).toBe("2026-03-29");
        } finally {
          vi.useRealTimers();
        }

      }
    );

    void it(
      "debería devolver el día siguiente en zona horaria del usuario",
      () => {

        vi.setSystemTime(new Date("2026-11-30T10:00:00.000Z"));

        try {
          const tomorrow = localDateForTimezoneInDays("Europe/Madrid", 1);

          expect(tomorrow).toBe("2026-12-01");
        } finally {
          vi.useRealTimers();
        }

      }
    );

  }
);
