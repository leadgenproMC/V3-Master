import {
  BLUEPRINT_SECTIONS,
  type BlueprintSection,
} from "@/features/marketing-approach/types/strategy.types";

export function createInitialBlueprint(): BlueprintSection[] {
  return BLUEPRINT_SECTIONS.map((section) => ({ ...section }));
}
