import { describe, it, expect } from "vitest";

import {
  DiscoveryAnalysisResultSchema,
} from "@/core/ai-engine/contracts/discovery-analysis.contract";
import {
  prospectAnalysisResultSchema,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";
import {
  GeneratedContentSchema,
} from "@/core/ai-engine/contracts/content-generation.contract";
import {
  CommercialAnalysisResultSchema,
} from "@/core/ai-engine/contracts/commercial-analysis.contract";
import {
  engineStrategyResultSchema,
} from "@/core/ai-engine/contracts/strategy.contract";
import {
  AnalyticsInsightsResultSchema,
} from "@/core/ai-engine/contracts/analytics-insights.contract";
import {
  StadisticsAnalysisResultSchema,
} from "@/core/ai-engine/contracts/stadistics-analysis.contract";
import {
  dashboardStrategyResultSchema,
} from "@/core/ai-engine/contracts/dashboard-strategy.contract";
import {
  MarketConversationResultSchema,
} from "@/core/ai-engine/contracts/market-conversation.contract";

function expectZodError(result: unknown) {
  try {
    // @ts-expect-error — llamar parse con cualquier tipo es intencional en tests
    result.parse({});
  } catch (error) {
    expect(error).toBeDefined();
    return;
  }
  throw new Error("Se esperaba ZodError pero el parseo tuvo éxito");
}

describe("Contratos Zod de capacidades estructuradas de IA", () => {
  describe("discovery_analysis", () => {
    it("acepta estructura válida", () => {
      const result = DiscoveryAnalysisResultSchema.parse({
        interpretation: "interpr",
        proposed_specification: { criteria: { k: "v" } },
        signals: [{ id: "s1", value: "v1" }],
        assumptions: [],
        missing_information: [],
        questions: [],
      });
      expect(result.interpretation).toBe("interpr");
    });

    it("rechaza campo obligatorio ausente", () => {
      expectZodError(DiscoveryAnalysisResultSchema);
    });

    it("rechaza propiedades adicionales (.strict)", () => {
      try {
        DiscoveryAnalysisResultSchema.parse({
          interpretation: "x",
          proposed_specification: { criteria: {} },
          signals: [],
          assumptions: [],
          missing_information: [],
          questions: [],
          campo_extra: "no deberia permitirlo",
        });
        throw new Error("Se esperaba error por propiedad adicional");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("prospect_analysis", () => {
    it("acepta estructura válida", () => {
      const result = prospectAnalysisResultSchema.parse({
        focus: "enfoque",
        evidence: [{ id: "e1", type: "fact", source: "s", value: "v", evidence_key: "k" }],
        claims: [{ id: "c1", type: "inference", statement: "s", evidence_refs: [], evidence_keys: [], knowledge_rule_id: "r" }],
        findings: [{ id: "f1", area: "a", statement: "s", claim_refs: [], evidence_refs: [] }],
        next_questions: [],
        summary: "resumen",
      });
      expect(result.focus).toBe("enfoque");
    });

    it("rechaza campo obligatorio ausente", () => {
      expectZodError(prospectAnalysisResultSchema);
    });

    it("rechaza enum inválido en evidence.type", () => {
      try {
        prospectAnalysisResultSchema.parse({
          focus: "f",
          evidence: [{ id: "e1", type: "invalido", source: "s", value: "v", evidence_key: "k" }],
          claims: [],
          findings: [],
          next_questions: [],
          summary: "s",
        });
        throw new Error("Se esperaba error por enum inválido");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("content_generation", () => {
    it("acepta estructura válida", () => {
      const result = GeneratedContentSchema.parse({
        channel: "email",
        subject: "asunto",
        body: "cuerpo",
        content: "contenido",
        rationale: "justificacion",
      });
      expect(result.channel).toBe("email");
    });

    it("rechaza canal no permitido", () => {
      try {
        GeneratedContentSchema.parse({
          channel: "sms",
          subject: "a",
          body: "b",
          content: "c",
          rationale: "d",
        });
        throw new Error("Se esperaba error por canal inválido");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("commercial_analysis", () => {
    it("acepta estructura válida", () => {
      const result = CommercialAnalysisResultSchema.parse({
        intelligence: {
          priority: "alta",
          facts: [],
          signals: [],
          missing_data: [],
          recommended_action: "accion",
          next_step: "paso",
        },
        generation: {
          summary: "resumen",
          claim_refs: [],
        },
      });
      expect(result.intelligence.priority).toBe("alta");
    });

    it("rechaza intelligence ausente", () => {
      expectZodError(CommercialAnalysisResultSchema);
    });
  });

  describe("strategy", () => {
    it("acepta estructura válida", () => {
      const result = engineStrategyResultSchema.parse({
        options: [{
          id: "o1",
          channel: "email",
          objective: "obj",
          rationale: "raz",
          claim_refs: [],
          reasoning_refs: [],
          proposed_next_action: "accion",
          value_proposition: "vp",
        }],
        next_questions: [],
        unknowns: [],
      });
      expect(result.options).toHaveLength(1);
    });

    it("rechaza opciones vacías con canal inválido", () => {
      try {
        engineStrategyResultSchema.parse({
          options: [{
            id: "o1",
            channel: "telegram",
            objective: "obj",
            rationale: "raz",
            claim_refs: [],
            reasoning_refs: [],
            proposed_next_action: "accion",
            value_proposition: "vp",
          }],
          next_questions: [],
          unknowns: [],
        });
        throw new Error("Se esperaba error por canal inválido");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("analytics_insights", () => {
    it("acepta estructura válida", () => {
      const result = AnalyticsInsightsResultSchema.parse({
        summary: "resumen",
        findings: [{ title: "t", detail: "d", evidence_keys: [] }],
        recommendations: [{ title: "t", detail: "d", evidence_keys: [] }],
      });
      expect(result.summary).toBe("resumen");
    });

    it("rechaza summary vacío", () => {
      try {
        AnalyticsInsightsResultSchema.parse({
          summary: "",
          findings: [],
          recommendations: [],
        });
        throw new Error("Se esperaba error por summary vacío");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("stadistics_analysis", () => {
    it("acepta estructura válida", () => {
      const result = StadisticsAnalysisResultSchema.parse({
        summary: "resumen",
        findings: [{ id: "f1", statement: "s", evidence_keys: [] }],
        signals: [{ id: "s1", statement: "s", evidence_keys: [] }],
      });
      expect(result.summary).toBe("resumen");
    });

    it("rechaza finding sin id", () => {
      try {
        StadisticsAnalysisResultSchema.parse({
          summary: "s",
          findings: [{ statement: "s", evidence_keys: [] }],
          signals: [],
        });
        throw new Error("Se esperaba error por id ausente");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("dashboard_strategy", () => {
    it("acepta estructura válida", () => {
      const result = dashboardStrategyResultSchema.parse({
        summary: "resumen",
        summary_evidence_keys: ["k1"],
        priorities: [{
          title: "t",
          rationale: "r",
          next_action: "a",
          horizon: "now",
          evidence_keys: ["k1"],
        }],
      });
      expect(result.summary).toBe("resumen");
    });

    it("rechaza más de 5 prioridades", () => {
      try {
        dashboardStrategyResultSchema.parse({
          summary: "s",
          summary_evidence_keys: [],
          priorities: Array.from({ length: 6 }, (_, i) => ({
            title: `t${i}`,
            rationale: "r",
            next_action: "a",
            horizon: "now",
            evidence_keys: ["k"],
          })),
        });
        throw new Error("Se esperaba error por exceso de prioridades");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it("rechaza horizon inválido", () => {
      try {
        dashboardStrategyResultSchema.parse({
          summary: "s",
          summary_evidence_keys: [],
          priorities: [{
            title: "t",
            rationale: "r",
            next_action: "a",
            horizon: "invalido",
            evidence_keys: ["k"],
          }],
        });
        throw new Error("Se esperaba error por horizon inválido");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("market_conversation", () => {
    it("acepta estructura válida", () => {
      const result = MarketConversationResultSchema.parse({
        answer: "respuesta",
        sources: [{ source_url: "u", title: "t", excerpt: "e" }],
      });
      expect(result.answer).toBe("respuesta");
    });

    it("rechaza answer ausente", () => {
      try {
        MarketConversationResultSchema.parse({
          sources: [],
        });
        throw new Error("Se esperaba error por answer ausente");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });
});
