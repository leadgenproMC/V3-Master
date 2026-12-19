import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  toDomainQualification,
  toPersistenceQualification,
} from "../../../core/domain/lead/lead.qualification-converter.ts";

import {
  LeadQualification,
} from "../../../core/domain/lead/lead.enums.ts";

describe("lead.qualification-converter — dominio <-> persistencia", () => {

  describe("toPersistenceQualification (dominio -> Supabase)", () => {

    it("'Alta oportunidad' se convierte a 'high'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.HIGH_OPPORTUNITY),
        "high"
      );
    });

    it("'Oportunidad' se convierte a 'medium'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.OPPORTUNITY),
        "medium"
      );
    });

    it("'Por revisar' se convierte a 'pending'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.REVIEW),
        "pending"
      );
    });

    it("'Baja' se convierte a 'low'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.LOW),
        "low"
      );
    });

    it("'pending' (dominio) se convierte a 'pending'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.PENDING),
        "pending"
      );
    });

    it("null se convierte a 'pending'", () => {
      assert.strictEqual(toPersistenceQualification(null), "pending");
    });

    it("undefined se convierte a 'pending'", () => {
      assert.strictEqual(toPersistenceQualification(undefined), "pending");
    });

    it("cadena vacía se convierte a 'pending'", () => {
      assert.strictEqual(toPersistenceQualification(""), "pending");
    });

    it("valor desconocido se convierte a 'pending' (nunca llega sin normalizar a Supabase)", () => {
      assert.strictEqual(toPersistenceQualification("Cualquiera"), "pending");
      assert.strictEqual(toPersistenceQualification(123), "pending");
    });
  });

  describe("toDomainQualification (Supabase -> dominio)", () => {

    it("'high' se convierte a 'Alta oportunidad'", () => {
      assert.strictEqual(
        toDomainQualification("high"),
        LeadQualification.HIGH_OPPORTUNITY
      );
    });

    it("'medium' se convierte a 'Oportunidad'", () => {
      assert.strictEqual(
        toDomainQualification("medium"),
        LeadQualification.OPPORTUNITY
      );
    });

    it("'pending' se convierte a 'Por revisar'", () => {
      assert.strictEqual(
        toDomainQualification("pending"),
        LeadQualification.PENDING
      );
    });

    it("'low' se convierte a 'Baja'", () => {
      assert.strictEqual(
        toDomainQualification("low"),
        LeadQualification.LOW
      );
    });

    it("null se convierte a 'Por revisar'", () => {
      assert.strictEqual(toDomainQualification(null), LeadQualification.PENDING);
    });

    it("undefined se convierte a 'Por revisar'", () => {
      assert.strictEqual(
        toDomainQualification(undefined),
        LeadQualification.PENDING
      );
    });

    it("valor desconocido se convierte a 'Por revisar' (sin lanzar INVALID_LEAD_QUALIFICATION)", () => {
      assert.strictEqual(
        toDomainQualification("Cualquiera"),
        LeadQualification.PENDING
      );
      assert.strictEqual(toDomainQualification(""), LeadQualification.PENDING);
    });
  });

  describe("round trip dominio -> persistencia -> dominio", () => {

    it("conserva cada cualificación del dominio en el ciclo completo", () => {
      const casos = [
        LeadQualification.HIGH_OPPORTUNITY,
        LeadQualification.OPPORTUNITY,
        LeadQualification.LOW,
        LeadQualification.PENDING,
      ];

      for (const original of casos) {
        const persistida = toPersistenceQualification(original);
        const devuelta = toDomainQualification(persistida);
        assert.strictEqual(devuelta, original);
      }
    });

    it("'Por revisar' (REVIEW) y 'pending' (PENDING) persisten ambas como 'pending'", () => {
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.REVIEW),
        "pending"
      );
      assert.strictEqual(
        toPersistenceQualification(LeadQualification.PENDING),
        "pending"
      );
    });

    it("la inversa de 'pending' devuelve el estado de dominio 'Por revisar'", () => {
      assert.strictEqual(
        toDomainQualification("pending"),
        LeadQualification.PENDING
      );
    });
  });
});
