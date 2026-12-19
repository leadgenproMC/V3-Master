import assert from "node:assert/strict";
import { describe, it } from "node:test";

// ============================================================
// Pruebas UNITARIES — Paquete compartido (@leadgenpro/shared)
// ============================================================
// Estas pruebas validan que el paquete compartido funciona
// correctamente y sus exportaciones son consistentes.
// ============================================================

// Importar desde el paquete compartido
import { Email } from "../../../packages/shared/src/primitives/Email";
import {
  LeadQualification,
  LeadStatus,
  LeadGenerationRequestStatus,
} from "../../../packages/shared/src/lead.enums";
import {
  CREDITS_PER_LEAD,
  MAX_LEADS_PER_REQUEST,
  MIN_LEADS_PER_REQUEST,
  DEFAULT_LEADS_PER_REQUEST,
  LEAD_QUALIFICATION_LABELS,
  LEAD_STATUS_LABELS,
} from "../../../packages/shared/src/lead.constants";
import type {
  Lead,
  DiscoveredLead,
  GenerateLeadsRequest,
  GenerateLeadsResponse,
  LeadGenerationRequest,
} from "../../../packages/shared/src/lead.types";

describe("Paquete compartido — Email", () => {
  it("Crea un email válido", () => {
    const email = Email.create("usuario@ejemplo.com");
    assert.strictEqual(email.getValue(), "usuario@ejemplo.com");
  });

  it("Rechaza email inválido", () => {
    assert.throws(() => {
      Email.create("no-es-un-email");
    }, /Invalid email format/);
  });

  it("Normaliza email a minúsculas y elimina espacios", () => {
    const email = Email.create("  Usuario@Ejemplo.COM  ");
    assert.strictEqual(email.getValue(), "usuario@ejemplo.com");
  });

  it("Compara emails correctamente", () => {
    const e1 = Email.create("a@b.com");
    const e2 = Email.create("a@b.com");
    const e3 = Email.create("c@d.com");
    assert.strictEqual(e1.equals(e2), true);
    assert.strictEqual(e1.equals(e3), false);
  });
});

describe("Paquete compartido — Enums de lead", () => {
  it("LeadQualification tiene los valores esperados", () => {
    assert.strictEqual(LeadQualification.HIGH, "high");
    assert.strictEqual(LeadQualification.MEDIUM, "medium");
    assert.strictEqual(LeadQualification.LOW, "low");
    assert.strictEqual(LeadQualification.PENDING, "pending");
  });

  it("LeadStatus tiene los valores esperados", () => {
    assert.strictEqual(LeadStatus.DELIVERED, "delivered");
    assert.strictEqual(LeadStatus.FAILED, "failed");
  });

  it("LeadGenerationRequestStatus tiene los valores esperados", () => {
    assert.strictEqual(LeadGenerationRequestStatus.PENDING, "pending");
    assert.strictEqual(LeadGenerationRequestStatus.PROCESSING, "processing");
    assert.strictEqual(LeadGenerationRequestStatus.COMPLETED, "completed");
    assert.strictEqual(LeadGenerationRequestStatus.FAILED, "failed");
  });
});

describe("Paquete compartido — Constantes de lead", () => {
  it("CREDITS_PER_LEAD es 1", () => {
    assert.strictEqual(CREDITS_PER_LEAD, 1);
  });

  it("MAX_LEADS_PER_REQUEST es 100", () => {
    assert.strictEqual(MAX_LEADS_PER_REQUEST, 100);
  });

  it("MIN_LEADS_PER_REQUEST es 1", () => {
    assert.strictEqual(MIN_LEADS_PER_REQUEST, 1);
  });

  it("DEFAULT_LEADS_PER_REQUEST es 10", () => {
    assert.strictEqual(DEFAULT_LEADS_PER_REQUEST, 10);
  });

  it("LEAD_QUALIFICATION_LABELS tiene las etiquetas esperadas", () => {
    assert.strictEqual(LEAD_QUALIFICATION_LABELS.high, "Alta oportunidad");
    assert.strictEqual(LEAD_QUALIFICATION_LABELS.medium, "Oportunidad");
    assert.strictEqual(LEAD_QUALIFICATION_LABELS.low, "Baja oportunidad");
    assert.strictEqual(LEAD_QUALIFICATION_LABELS.pending, "Por revisar");
  });

  it("LEAD_STATUS_LABELS tiene las etiquetas esperadas", () => {
    assert.strictEqual(LEAD_STATUS_LABELS.delivered, "Entregado");
    assert.strictEqual(LEAD_STATUS_LABELS.failed, "Fallido");
  });
});

describe("Paquete compartido — Tipos de lead", () => {
  it("Crea un Lead válido", () => {
    const lead: Lead = {
      id: "lead_1",
      companyName: "Acme Corp",
      qualification: "high",
      status: "delivered",
      niche: "marketing",
      location: "Madrid",
      createdAt: "2026-01-15T10:00:00Z",
    };
    assert.strictEqual(lead.companyName, "Acme Corp");
    assert.strictEqual(lead.qualification, "high");
    assert.strictEqual(lead.status, "delivered");
  });

  it("Crea un GenerateLeadsRequest válido", () => {
    const request: GenerateLeadsRequest = {
      niche: "marketing",
      location: "Madrid",
      quantity: 10,
    };
    assert.strictEqual(request.niche, "marketing");
    assert.strictEqual(request.location, "Madrid");
    assert.strictEqual(request.quantity, 10);
  });

  it("Crea un LeadGenerationRequest válido", () => {
    const request: LeadGenerationRequest = {
      id: "lgr_1",
      organizationId: "org_1",
      workspaceId: "ws_1",
      userId: "user_1",
      creditsRequested: 10,
      idempotencyKey: "key_1",
      status: "pending",
      createdAt: "2026-01-15T10:00:00Z",
    };
    assert.strictEqual(request.creditsRequested, 10);
    assert.strictEqual(request.status, "pending");
  });

  it("Crea un DiscoveredLead válido", () => {
    const lead: DiscoveredLead = {
      companyName: "Test Co",
      qualification: "medium",
    };
    assert.strictEqual(lead.companyName, "Test Co");
    assert.strictEqual(lead.qualification, "medium");
  });
});

describe("Paquete compartido — Consistencia de reglas de negocio", () => {
  it("Un crédito por lead solicitado es consistente en todas las capas", () => {
    // La constante CREDITS_PER_LEAD debe ser 1
    assert.strictEqual(CREDITS_PER_LEAD, 1);
    // Y la lógica de cálculo debe usar 1 crédito por lead
    const leadsSolicitados = 20;
    const creditosEsperados = leadsSolicitados * CREDITS_PER_LEAD;
    assert.strictEqual(creditosEsperados, 20);
  });

  it("Cantidad mínima y máxima de leads son consistentes", () => {
    assert.strictEqual(MIN_LEADS_PER_REQUEST, 1);
    assert.strictEqual(MAX_LEADS_PER_REQUEST, 100);
    assert.strictEqual(MIN_LEADS_PER_REQUEST <= MAX_LEADS_PER_REQUEST, true);
  });

  it("Cantidad por defecto está dentro del rango válido", () => {
    assert.strictEqual(
      DEFAULT_LEADS_PER_REQUEST >= MIN_LEADS_PER_REQUEST,
      true
    );
    assert.strictEqual(
      DEFAULT_LEADS_PER_REQUEST <= MAX_LEADS_PER_REQUEST,
      true
    );
  });
});
