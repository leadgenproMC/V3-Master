"use client";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import { useEffect, useState } from "react";

interface CreditPackCardProps {
  id: string;
  name: string;
  credits: number;
  price: number | null;
  currency: string;
  available: boolean;
  locale: string;
  loading?: boolean;
  onBuy: (packId: string) => void;
}

export default function CreditPackCard({
  id,
  name,
  credits,
  price,
  currency,
  available,
  locale,
  loading = false,
  onBuy,
}: CreditPackCardProps) {
  const [dictionary, setDictionary] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    let mounted = true;
    getDictionary(locale as Locale).then((dict) => {
      if (mounted) {
        setDictionary(dict);
      }
    });
    return () => {
      mounted = false;
    };
  }, [locale]);

  const t = dictionary?.pricing ?? {};

  const priceDisplay =
    price === null
      ? t?.pricePending ?? "—"
      : new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }).format(price);

  return (
    <article
      className="
        flex
        flex-col
        rounded-2xl
        border
        border-white/10
        bg-white/[0.03]
        p-6
        transition
        duration-200
        hover:border-[#6000FC]/40
      "
    >
      <div className="flex items-center justify-between mb-4">
        <span
          className="
            text-xs
            font-semibold
            text-[#6000FC]
          "
        >
          {name}
        </span>
      </div>

      <div className="mt-2">
        <span className="text-3xl font-semibold tracking-tight text-white">
          {priceDisplay}
        </span>
      </div>

      <div className="mt-4 flex-1">
        <p className="text-xs text-zinc-400 mb-3">
          {credits === 1
            ? `1 ${t?.creditSingular ?? "crédito"}`
            : `${credits} ${t?.creditPlural ?? "créditos"} ${t?.creditLeadGenPro ?? "de LeadGenPro"}`}
        </p>
        <p className="text-[10px] text-zinc-500">
          {t?.packBenefit ?? "Añade saldo con una compra única, sin contratar una suscripción."}
        </p>
      </div>

      <button
        type="button"
        disabled={loading || price === null || !available}
        onClick={() => onBuy(id)}
        className="
          mt-6
          w-full
          rounded-xl
          px-4
          py-3
          text-sm
          font-medium
          transition
          border border-white/10
          bg-white/[0.02]
          text-white/70
          hover:bg-white/[0.05]
          hover:text-white
          disabled:cursor-not-allowed disabled:opacity-50
        "
      >
        {loading
          ? t?.processing ?? "Procesando..."
          : price === null
            ? t?.packPending ?? "Pendiente"
            : !available
              ? t?.packUnavailable ?? "No disponible"
              : t?.packButton ?? "Comprar pack"}
      </button>
    </article>
  );
}
