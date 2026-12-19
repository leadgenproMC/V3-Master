import { z } from "zod";

export interface AnalyzeProspectInput {
  workspaceId: string;
  leadId: string;
  userId: string;
  question: string;
  language?: string;
}

export interface AnalyzeProspectContext {
  company_name?: string | null;
  niche?: string | null;
  location?: string | null;
  website?: string | null;
  email?: string | null;
  phone?: string | null;
}

export const analyzeProspectInputSchema = z.object({
  workspaceId: z.string().uuid("workspaceId debe ser un UUID válido"),
  leadId: z.string().uuid("leadId debe ser un UUID válido"),
  userId: z.string().uuid("userId debe ser un UUID válido"),
  question: z.string().min(1, "La pregunta es obligatoria"),
  language: z.string().optional().default("es"),
});

export type AnalyzeProspectInputValidated = z.infer<
  typeof analyzeProspectInputSchema
>;

export function validateAnalyzeProspectInput(
  input: unknown
): AnalyzeProspectInputValidated {
  return analyzeProspectInputSchema.parse(input);
}
