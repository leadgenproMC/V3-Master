import { z } from "zod";

export const libraryVisibilitySchema = z.enum([
  "private",
  "workspace",
  "master",
]);

export const libraryContentTypeSchema = z.enum([
  "research",
  "competitor_card",
  "report",
  "source",
  "comparison",
  "note",
  "strategy",
]);

export type LibraryVisibility = z.infer<typeof libraryVisibilitySchema>;
export type LibraryContentType = z.infer<typeof libraryContentTypeSchema>;

export const knowledgeItemSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid().nullable().optional(),
  user_id: z.string().uuid(),
  visibility: libraryVisibilitySchema,
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  content_type: libraryContentTypeSchema,
  source_id: z.string().nullable().optional(),
  source_type: z.string().nullable().optional(),
  content: z.record(z.string(), z.unknown()).default({}),
  tags: z.array(z.string()).default([]),
  version: z.number().int().min(1),
  is_master: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type KnowledgeItem = z.infer<typeof knowledgeItemSchema>;

export const createKnowledgeItemInputSchema = z.object({
  workspace_id: z.string().uuid().nullable().optional(),
  user_id: z.string().uuid(),
  visibility: libraryVisibilitySchema.default("private"),
  title: z.string().trim().min(1).max(300),
  description: z.string().nullable().optional(),
  content_type: libraryContentTypeSchema.default("note"),
  source_id: z.string().nullable().optional(),
  source_type: z.string().nullable().optional(),
  content: z.record(z.string(), z.unknown()).default({}),
  tags: z.array(z.string()).default([]),
});

export type CreateKnowledgeItemInput = z.infer<
  typeof createKnowledgeItemInputSchema
>;

export const updateKnowledgeItemInputSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid().nullable().optional(),
  user_id: z.string().uuid(),
  visibility: libraryVisibilitySchema.optional(),
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().nullable().optional(),
  content_type: libraryContentTypeSchema.optional(),
  source_id: z.string().nullable().optional(),
  source_type: z.string().nullable().optional(),
  content: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
});

export type UpdateKnowledgeItemInput = z.infer<
  typeof updateKnowledgeItemInputSchema
>;

export const knowledgeItemListSchema = z.array(knowledgeItemSchema);
export type KnowledgeItemList = z.infer<typeof knowledgeItemListSchema>;

export const libraryVisibilityLabels: Record<LibraryVisibility, string> = {
  private: "Privado",
  workspace: "Organización",
  master: "Maestro (LeadGenPro)",
};

export const libraryContentTypeLabels: Record<LibraryContentType, string> = {
  research: "Investigación",
  competitor_card: "Ficha de competidor",
  report: "Informe",
  source: "Fuente",
  comparison: "Comparativa",
  note: "Nota",
  strategy: "Estrategia",
};
