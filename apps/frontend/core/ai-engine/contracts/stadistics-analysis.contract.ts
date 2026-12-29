import { z } from "zod";

export interface StadisticsFinding {
  id: string;
  statement: string;
  evidence_keys: string[];
}

export interface StadisticsSignal {
  id: string;
  statement: string;
  evidence_keys: string[];
}

export interface StadisticsAnalysisResult {
  summary: string;
  findings: StadisticsFinding[];
  signals: StadisticsSignal[];
}

export const stadisticsFindingSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  evidence_keys: z.array(z.string()),
});

export const stadisticsSignalSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  evidence_keys: z.array(z.string()),
});

export const StadisticsAnalysisResultSchema = z.object({
  summary: z.string().min(1),
  findings: z.array(stadisticsFindingSchema),
  signals: z.array(stadisticsSignalSchema),
}).strict();

export function validateStadisticsAnalysisResult(
  result: unknown
): StadisticsAnalysisResult {
  return StadisticsAnalysisResultSchema.parse(result);
}
