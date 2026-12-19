"use client";

import { useEffect, useState } from "react";
import { Bell, ShieldCheck, TrendingUp, TrendingDown, Clock, X } from "lucide-react";

import type { MarketAlert } from "@/features/markets/contracts/alerts-panels-collaboration.schema";
import { alertTypeLabels, alertSeverityLabels, alertTypeColors } from "@/features/markets/contracts/alerts-panels-collaboration.schema";

interface AlertsBadgeProps {
  workspaceId: string;
}

export default function AlertsBadge({ workspaceId }: AlertsBadgeProps) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/markets/alerts?unread=true&workspaceId=${encodeURIComponent(workspaceId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        setUnreadCount(data.alerts?.length ?? 0);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, [workspaceId]);

  if (isLoading) return null;

  if (unreadCount === 0) return null;

  return (
    <div className="
      flex
      items-center
      gap-2
      rounded-full
      border
      border-rose-500/30
      bg-rose-500/10
      px-3
      py-1.5
      text-xs
      font-medium
      text-rose-300
    ">
      <Bell size={14} className="text-rose-400" />
      <span>{unreadCount} alerta{unreadCount > 1 ? "s" : ""} sin leer</span>
    </div>
  );
}

interface AlertsListProps {
  alerts: MarketAlert[];
  onMarkRead?: (alertId: string) => void;
}

export function AlertsList({
  alerts,
  onMarkRead,
}: AlertsListProps) {
  if (!alerts.length) {
    return (
      <div className="
        rounded-xl
        border
        border-dashed
        border-white/10
        bg-black/25
        px-6
        py-12
        text-center
      ">
        <Bell size={32} className="mx-auto text-white/20" />
        <h3 className="mt-4 text-sm font-semibold text-white">
          No hay alertas
        </h3>
        <p className="mt-2 text-sm text-white/50">
          Las alertas aparecerán aquí cuando se detecten cambios en el mercado.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className={
            alert.is_read
              ? "group rounded-xl border p-4 transition border-white/10 bg-white/[0.025]"
              : "group rounded-xl border p-4 transition border-[#6000fc]/30 bg-[#6000fc]/[0.05]"
          }
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={
                    alertTypeColors[alert.severity as keyof typeof alertTypeColors]
                      ? `inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${alertTypeColors[alert.severity as keyof typeof alertTypeColors]}`
                      : "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] border-white/10 text-zinc-400"
                  }
                >
                  {alertSeverityLabels[alert.severity as keyof typeof alertSeverityLabels]}
                </span>
                {!alert.is_read && (
                  <span className="
                    inline-flex
                    items-center
                    gap-1
                    rounded
                    border
                    border-white/10
                    px-2
                    py-0.5
                    text-[10px]
                    text-zinc-500
                  ">
                    Nuevo
                  </span>
                )}
              </div>
              <h4 className="text-sm font-semibold text-white truncate">
                {alert.title}
              </h4>
              <p className="mt-1 text-xs text-zinc-400 truncate">
                {alert.description ?? alertTypeLabels[alert.alert_type as keyof typeof alertTypeLabels] ?? alert.alert_type}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-500 shrink-0">
              <Clock size={12} />
              <span>{new Date(alert.created_at).toLocaleDateString()}</span>
              {!alert.is_read && (
                <button
                  type="button"
                  onClick={() => onMarkRead?.(alert.id)}
                  className="
                    flex
                    h-7
                    w-7
                    items-center
                    justify-center
                    rounded
                    border
                    border-white/10
                    text-zinc-500
                    transition
                    hover:bg-white/5
                    hover:text-white
                  "
                  aria-label="Marcar como leída"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
