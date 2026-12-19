"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  createClient,
} from "@/lib/supabase/client";

import type {
  ActivePromotion,
} from "@/promotions/types/active-promotion.types";

export function useRealtimeCredits(
  workspaceId: string | undefined
) {
  const [balance, setBalance] =
    useState<number | null>(null);

  const [personalBalance, setPersonalBalance] =
    useState<number>(0);

  const [workspaceBalance, setWorkspaceBalance] =
    useState<number>(0);

  const [organizationBalance, setOrganizationBalance] =
    useState<number | null>(null);

  const [initialCredits, setInitialCredits] =
    useState<number>(0);

  const [promotionalCredits, setPromotionalCredits] =
    useState<number>(0);

  const [purchasedCredits, setPurchasedCredits] =
    useState<number>(0);

  const [consumedCredits, setConsumedCredits] =
    useState<number>(0);

  const [spendableBalance, setSpendableBalance] =
    useState<number>(0);

  const [gapNoReconciliado, setGapNoReconciliado] =
    useState<number>(0);

  const [dailyCredits, setDailyCredits] =
    useState<number>(0);

  const [dailyCreditsTotal, setDailyCreditsTotal] =
    useState<number>(0);

  const [nextDailyGrantDate, setNextDailyGrantDate] =
    useState<string | null>(null);

  const [nextPromotionGrantDate, setNextPromotionGrantDate] =
    useState<string | null>(null);

  const [nextPromotionAmount, setNextPromotionAmount] =
    useState<number | null>(null);

  const [promotion, setPromotion] =
    useState<ActivePromotion | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<any>(null);

  async function refreshBalance() {
    if (!workspaceId) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/credits/balance?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        const message = `HTTP ${response.status}`;
        setError(message);
        setIsLoading(false);
        return;
      }

      const data = await response.json();

      setBalance(data.balance ?? null);
      setPersonalBalance(data.personalBalance ?? 0);
      setWorkspaceBalance(data.workspaceBalance ?? 0);
      setOrganizationBalance(data.organizationBalance ?? null);
      setSpendableBalance(data.spendableBalance ?? 0);
      setGapNoReconciliado(data.gapNoReconciliado ?? 0);

      setInitialCredits(
        data.initialCredits ?? 0
      );

      setPromotionalCredits(
        data.promotionalCredits ?? 0
      );

      setPurchasedCredits(
        data.purchasedCredits ?? 0
      );

      setConsumedCredits(
        data.consumedCredits ?? 0
      );

      setDailyCredits(
        data.dailyCredits ?? 0
      );

      setDailyCreditsTotal(
        data.dailyCreditsTotal ?? 0
      );

      setNextDailyGrantDate(
        data.nextDailyGrantDate ?? null
      );

      setNextPromotionGrantDate(
        data.nextPromotionGrantDate ?? null
      );

      setNextPromotionAmount(
        data.nextPromotionAmount ?? null
      );

      setPromotion(
        data.promotion ?? null
      );

      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      setError(message);
      // No borrar un saldo válido anterior por un error temporal
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (!workspaceId) {
      setIsLoading(false);
      setError(null);
      return;
    }

    refreshBalance();

    if (channelRef.current) {
      try {
        createClient().removeChannel(channelRef.current);
      } catch {
        // ignore
      }
      channelRef.current = null;
    }

    const setupChannel = async () => {
      try {
        const supabase = createClient();

        // Obtener el usuario autenticado para suscribirse a cambios
        // en su cartera personal (personal_credits), donde se acreditan
        // los 70 créditos iniciales promocionales.
        const { data: { user: authUser } } =
          await supabase.auth.getUser();
        const userId = authUser?.id ?? null;

        const channel = supabase.channel(`credits-${workspaceId}`);

        // La suscripción se inicia después de registrar los listeners.

        channel.on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "workspace_credits",
            filter:
              `workspace_id=eq.${workspaceId}`,
          },
          () => {
            refreshBalance();
          }
        );

        // Suscribirse también a cambios en la cartera personal del
        // usuario, donde se registran los créditos iniciales (70) y
        // los créditos diarios. Sin esta suscripción, una concesión
        // de créditos personales realizada tras la carga de la página
        // no se reflejaría en la interfaz hasta recargar manualmente.
        if (userId) {
          channel.on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "personal_credits",
              filter: `user_id=eq.${userId}`,
            },
            () => {
              refreshBalance();
            }
          );
        }

        channel.subscribe();
        channelRef.current = channel;
      } catch {
        // Realtime no disponible; el saldo se obtiene vía refreshBalance
      }
    };

    setupChannel();

    return () => {
      if (channelRef.current) {
        try {
          createClient().removeChannel(channelRef.current);
        } catch {
          // ignore
        }
        channelRef.current = null;
      }
    };
  }, [workspaceId]);

  return {
    balance,
    personalBalance,
    workspaceBalance,
    organizationBalance,
    spendableBalance,
    initialCredits,
    promotionalCredits,
    purchasedCredits,
    consumedCredits,
    dailyCredits,
    dailyCreditsTotal,
    nextDailyGrantDate,
    nextPromotionGrantDate,
    nextPromotionAmount,
    gapNoReconciliado,
    promotion,
    refreshBalance,
    isLoading,
    error,
  };
}
