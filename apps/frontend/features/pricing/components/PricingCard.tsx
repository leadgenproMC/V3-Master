"use client";

import type { Plan } from "@/core/billing/types/billing.types";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import { useEffect, useState } from "react";

interface PricingCardProps {
  plan: Plan;
  name: string;
  intervalPrices: Record<"month" | "quarter" | "year", string | null>;
  description: string;
  features: string[];
  highlighted?: boolean;
  buttonLabel: string;
  disabled?: boolean;
  onAction?: () => void;
  annualButtonLabel?: string;
  annualDisabled?: boolean;
  onAnnualAction?: () => void;
  annualComingSoon?: string;
  contractLink?: string;
  onContractClick?: () => void;
  locale: string;
}

export default function PricingCard({
  name,
  intervalPrices,
  description,
  features,
  highlighted = false,
  buttonLabel,
  disabled = false,
  onAction,
  annualButtonLabel,
  annualDisabled = false,
  onAnnualAction,
  annualComingSoon,
  contractLink,
  onContractClick,
  locale = "es",
}: PricingCardProps) {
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

  const monthlyPrice = intervalPrices.month ?? null;
  const isFree = monthlyPrice === null;

  return (
    <article
      className={`
        relative
        flex
        h-full
        flex-col
        rounded-2xl
        border
        p-6
        transition
        duration-200

        ${
          highlighted
            ? "border-[#6000FC]/50 bg-[#6000FC]/[0.08] shadow-[0_0_40px_rgba(96,0,252,0.12)]"
            : "border-white/10 bg-white/[0.03]"
        }
      `}
    >
      {highlighted ? (
        <div
          className="
            absolute
            -top-3
            left-1/2
            -translate-x-1/2
            rounded-full
            border
            border-[#6000FC]/30
            bg-[#6000FC]/15
            px-3
            py-1
            text-xs
            font-medium
            text-[#6000FC]
          "
        >
          {t?.mostPopular ?? "Más elegido"}
        </div>
      ) : null}

      <div>
        <h2 className="text-xl font-semibold text-white">
          {name}
        </h2>

        <p className="mt-2 min-h-10 text-sm leading-5 text-white/50">
          {description}
        </p>
      </div>

      <div className="mt-6">
        <span className="text-4xl font-semibold tracking-tight text-white">
          {monthlyPrice ?? t?.priceFree ?? "Gratis"}
        </span>

        {monthlyPrice && monthlyPrice !== "Gratis" && monthlyPrice !== "Free" ? (
          <span className="ml-1 text-sm text-white/40">
            {t?.perMonth ?? "/mes"}
          </span>
        ) : null}

        {intervalPrices.quarter && (
          <div className="mt-1 text-xs text-white/40">
            {t?.intervalQuarterly ?? "Trimestral"}:{" "}
            {intervalPrices.quarter}
            <span className="ml-1">{t?.perQuarter ?? "/trimestre"}</span>
          </div>
        )}

        {intervalPrices.year && (
          <div className="mt-1 text-xs text-white/40">
            {t?.intervalAnnual ?? "Anual"}:{" "}
            {intervalPrices.year}
            <span className="ml-1">{t?.perYear ?? "/año"}</span>
          </div>
        )}
      </div>

      <ul className="mt-6 flex-1 space-y-3">
        {features.map((feature) => (
          <li
            key={feature}
            className="flex gap-2 text-sm text-white/70"
          >
            <span className="mt-0.5 text-[#6000FC]">
              ✓
            </span>

            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={disabled}
        onClick={onAction}
        className={`
          mt-8
          w-full
          rounded-xl
          px-4
          py-3
          text-sm
          font-medium
          transition

          ${
            highlighted
              ? "bg-[#6000FC] text-white hover:bg-[#6000FC]/90"
              : "border border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]"
          }

          ${
            disabled
              ? "cursor-not-allowed opacity-40"
              : ""
          }
        `}
      >
        {buttonLabel}
      </button>

      {annualButtonLabel && (
        <button
          type="button"
          disabled={annualDisabled}
          onClick={onAnnualAction}
          className={`
            mt-3
            w-full
            rounded-xl
            px-4
            py-2.5
            text-sm
            font-medium
            transition

            border border-white/10
            bg-white/[0.02]
            text-white/70
            hover:bg-white/[0.05]

            ${
              annualDisabled
                ? "cursor-not-allowed opacity-50"
                : ""
            }
          `}
        >
          {annualButtonLabel}
          {annualDisabled && annualComingSoon && (
            <span className="ml-2 text-xs text-white/40">
              {annualComingSoon}
            </span>
          )}
        </button>
      )}

      {contractLink && (
        <button
          type="button"
          onClick={onContractClick}
          className="
            mt-4
            w-full
            rounded-xl
            border
            border-white/10
            bg-white/[0.02]
            px-4
            py-2.5
            text-sm
            font-medium
            text-white/70
            transition-colors
            hover:bg-white/[0.05]
            hover:text-white
          "
        >
          {contractLink}
        </button>
      )}
    </article>
  );
}
