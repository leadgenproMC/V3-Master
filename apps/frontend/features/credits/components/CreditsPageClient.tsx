"use client";

import { useEffect, useState } from "react";

import {
  useRealtimeCredits,
} from "@/core/credits/hooks/useRealtimeCredits";

interface CreditHistoryItem {
  type: string;
  amount: number;
  previousBalance: number | null;
  newBalance: number | null;
  createdAt: string | null;
  reason: string;
  runId: string | null;
  leadId: string | null;
  idempotencyKey: string | null;
}

interface CreditsPageClientProps {
  locale: string;
  workspaceId: string;
  creditsDict: Record<string, any>;
  commonDict: Record<string, any>;
}

export default function CreditsPageClient({
  locale,
  workspaceId,
  creditsDict,
  commonDict,
}: CreditsPageClientProps) {
  const {
    balance,
    initialCredits,
    promotionalCredits,
    purchasedCredits,
    dailyCreditsTotal,
    spendableBalance,
    consumedCredits: ledgerConsumedCredits,
    nextDailyGrantDate,
    nextPromotionGrantDate,
    nextPromotionAmount,
    refreshBalance,
    isLoading,
    error,
  } = useRealtimeCredits(workspaceId);

  const [history, setHistory] =
    useState<CreditHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] =
    useState(false);
  const [loadingRefresh, setLoadingRefresh] =
    useState(false);

  const consumedCredits = ledgerConsumedCredits ?? 0;

  const loadHistory = async () => {
    setLoadingHistory(true);

    try {
      const response =
        await fetch(
          "/api/credits/history",
          {
            cache: "no-store",
          }
        );

      if (response.ok) {
        const data =
          await response.json();

        setHistory(
          data.history ?? []
        );
      }
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [workspaceId]);

  const handleRefresh = async () => {
    setLoadingRefresh(true);
    await refreshBalance();
    await loadHistory();
    setLoadingRefresh(false);
  };

  const t = (key: string, fallback: string = "") =>
    creditsDict?.[key] ?? commonDict?.[key] ?? fallback;

  const typeLabels: Record<string, string> = {
    initial_grant: t("initialGrant", "Créditos iniciales"),
    daily_grant: t("dailyAccrual", "Créditos diarios"),
    consume: t("perLead", "Consumo por lead"),
    top_up: "Reposición",
    adjustment: "Ajuste",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">
          {t("title", "Créditos")}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {t("balance", "Saldo disponible")}
        </p>
      </div>

      {/* TARJETAS DE RESUMEN */}
      {isLoading && (
        <div className="h-48 flex items-center justify-center">
          <p className="text-sm text-zinc-500">
            Cargando créditos...
          </p>
        </div>
      )}

      {error && !isLoading && (
        <div className="h-48 flex items-center justify-center">
          <p className="text-sm text-red-400">
            Error al cargar créditos: {error}
          </p>
        </div>
      )}

      {!isLoading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                {t("initial", "Créditos iniciales")}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {initialCredits ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                {t("daily", "Créditos diarios")}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {dailyCreditsTotal ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                {t("promotionalCredits", "Créditos promocionales")}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {promotionalCredits ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                {t("totalCredits", "Total de créditos")}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {spendableBalance ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
              <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                {t("consumed", "Créditos consumidos")}
              </p>
              <p className="mt-2 text-2xl font-semibold text-zinc-400">
                {consumedCredits}
              </p>
            </div>
          </div></>
      )}

      {/* SALDO PRINCIPAL */}
      {isLoading && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="flex items-center justify-center h-32">
            <p className="text-sm text-zinc-500">
              Cargando saldo...
            </p>
          </div>
        </div>
      )}

      {error && !isLoading && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-400">
                {t("balance", "Saldo disponible")}
              </p>
              <p className="mt-1 text-3xl font-bold text-red-400">
                —
              </p>
            </div>
          </div>
        </div>
      )}

      {!isLoading && !error && (
        <div className="rounded-xl border border-[#6000FC]/30 bg-[#6000FC]/10 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-400">
                {t("balance", "Saldo disponible")}
              </p>
              <p className="mt-1 text-3xl font-bold text-[#6000FC]">
                {balance === null ? "—" : spendableBalance}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loadingRefresh}
              className="
                flex
                items-center
                gap-2
                rounded-lg
                border
                border-[#6000FC]/30
                bg-[#6000FC]/10
                px-3
                py-2
                text-sm
                text-[#6000FC]
                transition
                hover:bg-[#6000FC]/20
                disabled:opacity-50
                disabled:cursor-not-allowed
              "
            >
              {loadingRefresh ? (
                <span className="text-xs">Actualizando...</span>
              ) : (
                <span>{t("refresh", "Actualizar")}</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* HISTORIAL */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white">
            {t("history", "Historial de movimientos")}
          </h2>
          <p className="text-xs text-zinc-500">
            {t("noConsumedOnReuse", "El crédito se usa una sola vez; el prospecto puede trabajarse después dentro de la plataforma.")}
          </p>
        </div>

        {loadingHistory && history.length === 0 && (
          <div className="h-48 flex items-center justify-center">
            <p className="text-sm text-zinc-500">
              Cargando historial...
            </p>
          </div>
        )}

        {!loadingHistory && history.length === 0 && (
          <div className="h-48 flex items-center justify-center">
            <p className="text-sm text-zinc-500">
              Sin movimientos registrados
            </p>
          </div>
        )}

        {!loadingHistory && history.length > 0 && (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/30">
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Fecha
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Tipo
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Cantidad
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Saldo anterior
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Saldo nuevo
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 uppercase">
                    Motivo
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr
                    key={
                      item.createdAt +
                      "-" +
                      item.type +
                      "-" +
                      item.idempotencyKey
                    }
                    className="border-b border-zinc-800/50"
                  >
                    <td className="px-4 py-3 text-sm text-zinc-400">
                      {item.createdAt
                        ? new Date(
                            item.createdAt
                          ).toLocaleDateString(
                            locale === "it"
                              ? "it-IT"
                              : locale === "en"
                                ? "en-US"
                                  : "es-ES"
                          )
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-white">
                      {typeLabels[item.type] ?? item.type}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={
                          "font-medium " +
                          (item.type === "consume"
                            ? "text-zinc-400"
                            : item.amount > 0
                              ? "text-[#6000FC]"
                              : "text-white")
                        }
                      >
                        {item.amount > 0 &&
                          item.type !== "consume"
                          ? "+"
                          : ""}
                        {item.amount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-400">
                      {item.previousBalance === null
                        ? t("balanceNotAvailable")
                        : item.previousBalance}
                    </td>
                    <td className="px-4 py-3 text-sm text-white">
                      {item.newBalance === null
                        ? t("balanceNotAvailable")
                        : item.newBalance}
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-400">
                      {item.reason || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
