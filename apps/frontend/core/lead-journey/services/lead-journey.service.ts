import {
  createLeadJourney,
  reserveCreditForLeadJourney,
  consumeCreditForLeadJourney,
  releaseCreditForLeadJourney,
  getLeadJourneysByWorkspace,
  getLeadJourneyById,
} from "@/core/lead-journey/repositories/lead-journey.repository";

import {
  getWorkspaceCredits,
  consumeWorkspaceCredits,
} from "@/core/credits/repositories/credits.repository";

import {
  CreditService,
} from "@/core/credits/services/credit.service";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type {
  LeadJourney,
} from "@/types/tenant.types";

export async function startLeadJourney({
  workspaceId,
  userId,
  prospectId,
  prospectName,
}: {
  workspaceId: string;
  userId: string;
  prospectId: string;
  prospectName?: string;
}): Promise<{
  leadJourney: LeadJourney;
  creditsRemaining: number;
}> {
  const leadJourney =
    await createLeadJourney({
      workspaceId,
      userId,
      prospectId,
      prospectName,
    });

  const {
    data: credits,
  } = await getWorkspaceCredits(
    workspaceId,
    userId,
  );

  const balance =
    credits?.balance ?? 0;

  if (balance < 1) {
    throw new Error("INSUFFICIENT_CREDITS");
  }

  await reserveCreditForLeadJourney(leadJourney.id);

  const {
    data: updatedCredits,
  } = await getWorkspaceCredits(
    workspaceId,
    userId,
  );

  return {
    leadJourney,
    creditsRemaining: updatedCredits?.balance ?? 0,
  };
}

export async function completeLeadJourney(
  leadJourneyId: string,
): Promise<LeadJourney> {
  const leadJourney =
    await getLeadJourneyById(leadJourneyId);

  if (!leadJourney) {
    throw new Error("LEAD_JOURNEY_NOT_FOUND");
  }

  if (leadJourney.creditConsumed) {
    throw new Error("LEAD_JOURNEY_ALREADY_CONSUMED");
  }

  const { suficiente, balance } =
    await CreditService.validarSaldoSuficiente(
      leadJourney.workspaceId,
      leadJourney.userId,
      leadJourney.creditAmount ?? 1,
    );

    if (!suficiente) {
      throw new Error("INSUFFICIENT_CREDITS");
    }

  const result = await consumeCreditForLeadJourney(leadJourneyId);

  // Segunda comprobación de doble consumo antes del débito de saldo.
  // Si otra ejecución ya marcó credit_consumed, no descontar saldo dos veces.
  const leadJourneyAfterConsume =
    await getLeadJourneyById(leadJourneyId);

  if (leadJourneyAfterConsume?.creditConsumed && !result.creditConsumed) {
    throw new Error("LEAD_JOURNEY_ALREADY_CONSUMED");
  }

  // Consumir el crédito del workspace
  await consumeWorkspaceCredits(
    leadJourney.workspaceId,
    leadJourney.userId,
    leadJourney.creditAmount ?? 1,
    `lead_journey:${leadJourneyId}`,
    leadJourney.id,
  );

  return result;
}

export async function cancelLeadJourney(
  leadJourneyId: string,
): Promise<LeadJourney> {
  const leadJourney =
    await getLeadJourneyById(leadJourneyId);

  if (!leadJourney) {
    throw new Error("LEAD_JOURNEY_NOT_FOUND");
  }

  if (leadJourney.creditReserved && !leadJourney.creditConsumed) {
    const {
      data: credits,
    } = await getWorkspaceCredits(
      leadJourney.workspaceId,
      leadJourney.userId,
    );

    await releaseCreditForLeadJourney(leadJourneyId);

    if (credits) {
      // Liberar reserva de crédito sin consumo negativo.
      // La liberación de la reserva ya restaura el crédito disponible.
      // No se llama a consumeWorkspaceCredits con cantidad negativa.
    }
  }

  return releaseCreditForLeadJourney(leadJourneyId);
}

export async function listLeadJourneys(
  workspaceId: string,
): Promise<LeadJourney[]> {
  return getLeadJourneysByWorkspace(workspaceId);
}

export async function getLeadJourney(
  leadJourneyId: string,
): Promise<LeadJourney | null> {
  return getLeadJourneyById(leadJourneyId);
}
