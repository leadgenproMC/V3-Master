import { z } from "zod";

export const createProspectWorkspaceSchema = z.object({
  leadId: z.string().uuid("leadId debe ser un UUID válido"),
});

export type CreateProspectWorkspaceInput = z.infer<
  typeof createProspectWorkspaceSchema
>;

export function validateCreateProspectWorkspaceInput(
  input: unknown
): CreateProspectWorkspaceInput {
  return createProspectWorkspaceSchema.parse(input);
}
