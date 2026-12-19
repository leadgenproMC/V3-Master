import assert from "node:assert/strict";

import { describe, it } from "node:test";

import {
  mapDiscoveredLeadToGenerated,
  mapDiscoveredLeadsToGenerated,
  mapGeneratedLeadToFinalized,
} from "../mappers/lead.mapper.ts";

import type { DiscoveredLeadDTO } from "../dto/discovered-lead.dto.ts";

function buildDiscoveredLead(overrides: Partial<DiscoveredLeadDTO> = {}): DiscoveredLeadDTO {
  return {
    source: "mock",
    externalId: "mock-1",
    companyName: "Empresa Test",
    category: "Restaurante",
    location: "Madrid, España",
    website: "https://www.empresa.com",
    phone: "+34 600 000 001",
    email: "contacto@empresa.com",
    name: "Contacto Comercial",
    qualification: "Oportunidad",
    simulated: true,
    ...overrides,
  };
}

describe("Lead Mapper — cualificación y campos necesarios", () => {

  describe("mapDiscoveredLeadToGenerated", () => {

    it("debe preservar la cualificación del proveedor (Alta oportunidad)", () => {
      const lead = buildDiscoveredLead({ qualification: "Alta oportunidad" });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.qualification, "Alta oportunidad");
    });

    it("debe preservar la cualificación del proveedor (Oportunidad)", () => {
      const lead = buildDiscoveredLead({ qualification: "Oportunidad" });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.qualification, "Oportunidad");
    });

    it("debe preservar la cualificación del proveedor (Por revisar)", () => {
      const lead = buildDiscoveredLead({ qualification: "Por revisar" });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.qualification, "Por revisar");
    });

    it("debe preservar la cualificación del proveedor (Baja — no cobrable pero conservada)", () => {
      const lead = buildDiscoveredLead({ qualification: "Baja" });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.qualification, "Baja");
    });

    it("no debe inventar cualificación cuando el proveedor no aporta una (undefined)", () => {
      const lead = buildDiscoveredLead({ qualification: undefined });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.qualification, undefined);
    });

    it("no debe convertir leads sin cualificación en cualificados automáticamente", () => {
      const lead = buildDiscoveredLead({ qualification: undefined });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.notStrictEqual(result.qualification, "Oportunidad");
      assert.notStrictEqual(result.qualification, "Alta oportunidad");
    });

    it("debe preservar el nombre del contacto (name)", () => {
      const lead = buildDiscoveredLead({ name: "Juan Pérez" });
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.name, "Juan Pérez");
    });

    it("debe mapear todos los campos requeridos para generación y persistencia", () => {
      const lead = buildDiscoveredLead();
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.companyName, "Empresa Test");
      assert.strictEqual(result.niche, "Restauración");
      assert.strictEqual(result.location, "Madrid, España");
      assert.strictEqual(result.website, "https://www.empresa.com");
      assert.strictEqual(result.email, "contacto@empresa.com");
      assert.strictEqual(result.phone, "+34 600 000 001");
      assert.strictEqual(result.name, "Contacto Comercial");
      assert.strictEqual(result.qualification, "Oportunidad");
    });

    it("debe usar valores vacíos para campos opcionales ausentes", () => {
      const lead: DiscoveredLeadDTO = {
        source: "google",
        companyName: "Empresa Sin Datos",
      };
      const result = mapDiscoveredLeadToGenerated(lead, "Restauración");

      assert.strictEqual(result.location, "");
      assert.strictEqual(result.website, "");
      assert.strictEqual(result.email, "");
      assert.strictEqual(result.phone, "");
      assert.strictEqual(result.name, undefined);
      assert.strictEqual(result.qualification, undefined);
    });
  });

  describe("mapDiscoveredLeadsToGenerated", () => {

    it("debe preservar cualificación en todos los leads de un lote", () => {
      const leads = [
        buildDiscoveredLead({ qualification: "Alta oportunidad" }),
        buildDiscoveredLead({ qualification: "Oportunidad" }),
        buildDiscoveredLead({ qualification: "Por revisar" }),
        buildDiscoveredLead({ qualification: undefined }),
      ];

      const results = mapDiscoveredLeadsToGenerated(leads, "Restauración");

      assert.strictEqual(results.length, 4);
      assert.strictEqual(results[0]?.qualification, "Alta oportunidad");
      assert.strictEqual(results[1]?.qualification, "Oportunidad");
      assert.strictEqual(results[2]?.qualification, "Por revisar");
      assert.strictEqual(results[3]?.qualification, undefined);
    });
  });

  describe("mapGeneratedLeadToFinalized — cadena hasta finalize_lead_generation", () => {

    it("debe llevar la cualificación al input de finalización (cobrable)", () => {
      const generated = {
        companyName: "Empresa Test",
        niche: "Restauración",
        location: "Madrid, España",
        website: "https://www.empresa.com",
        email: "contacto@empresa.com",
        phone: "+34 600 000 001",
        name: "Contacto Comercial",
        qualification: "Alta oportunidad",
      };

      const finalized = mapGeneratedLeadToFinalized(generated);

      assert.strictEqual(finalized.qualification, "Alta oportunidad");
      assert.strictEqual(finalized.companyName, "Empresa Test");
      assert.strictEqual(finalized.niche, "Restauración");
      assert.strictEqual(finalized.name, "Contacto Comercial");
    });

    it("debe llevar qualification undefined cuando el lead no tiene cualificación (pendiente de revisión, no cobrable)", () => {
      const generated = {
        companyName: "Empresa Test",
        niche: "Restauración",
        location: "Madrid, España",
        website: "",
        email: "",
        phone: "",
        name: undefined,
        qualification: undefined,
      };

      const finalized = mapGeneratedLeadToFinalized(generated);

      assert.strictEqual(finalized.qualification, undefined);
    });
  });
});
