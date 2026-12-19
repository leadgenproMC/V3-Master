"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import PricingCard from "./PricingCard";
import CreditPackCard from "./CreditPackCard";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import {
  SUBSCRIPTION_PRICES,
  formatPrice,
} from "@/core/billing/pricing-config";
import { CREDIT_PACKS } from "@/core/billing/services/credit-pack.catalog";

export type PricingPlan = "free" | "pro" | "premium";

export type IntervalPrices = Record<
  "month" | "quarter" | "year",
  string | null
>;

interface PricingPageProps {
  variant?: "pricing" | "free-plan-landing";
}

export default function PricingPage({
  variant = "pricing",
}: PricingPageProps) {
  const params = useParams();
  const router = useRouter();

  const locale =
    typeof params.locale === "string"
      ? params.locale
      : "es";

  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);

  const [loadingPlan, setLoadingPlan] =
    useState<PricingPlan | null>(null);

  useEffect(() => {
    let mounted = true;

    getDictionary(
      locale as Locale,
    ).then(
      (dict) => {
        if (mounted) {
          setDictionary(dict);
        }
      },
    );

    return () => {
      mounted = false;
    };
  }, [locale]);

  const t =
    dictionary?.pricing ?? {};
  const isFreePlanLanding = variant === "free-plan-landing";

  const planDisplayNames: Record<PricingPlan, string> = {
    free: t?.plans?.free?.name ?? "Free",
    pro: t?.plans?.pro?.name ?? "LeadGenPro Plus",
    premium: t?.plans?.premium?.name ?? "LeadGenPro Elite",
  };

  function intervalPricesForPlan(
    plan: PricingPlan,
  ): IntervalPrices {
    const prices = SUBSCRIPTION_PRICES[plan];
    return {
      month: prices.month
        ? formatPrice(prices.month.amountCents, locale)
        : null,
      quarter: prices.quarter
        ? formatPrice(prices.quarter.amountCents, locale)
        : null,
      year: prices.year
        ? formatPrice(prices.year.amountCents, locale)
        : null,
    };
  }

  async function handleCheckout(plan: PricingPlan) {
    setLoadingPlan(plan);

    try {
      router.push(
        `/${locale}/checkout?plan=${plan}&interval=month`
      );
    } catch (error) {
      console.error(
        "Pricing checkout navigation error:",
        error
      );
    } finally {
      setLoadingPlan(null);
    }
  }

  function handleBuyPack(packId: string) {
    router.push(
      `/${locale}/checkout?creditPackId=${encodeURIComponent(packId)}`
    );
  }

  const creditPacksSection = (
    <section
      className="
        mt-12
        rounded-2xl
        border
        border-white/10
        bg-white/[0.03]
        p-6 sm:p-8
      "
    >
      <div className="mb-8 text-center">
        <h2 className="mb-3 text-2xl font-semibold text-white">
          {t?.creditPacks ?? "Packs de créditos adicionales"}
        </h2>
        <p className="mx-auto max-w-2xl text-sm text-zinc-400">
          {t?.creditPacksDesc ?? "Añade créditos para las operaciones de la plataforma que los requieren. Los packs son una compra única, independiente de una suscripción."}
        </p>
      </div>

      <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.values(CREDIT_PACKS).map((pack) => (
          <CreditPackCard
            key={pack.id}
            id={pack.id}
            name={pack.name}
            credits={pack.credits}
            price={pack.price}
            currency={pack.currency}
            available={pack.available}
            locale={locale}
            onBuy={() => handleBuyPack(pack.id)}
          />
        ))}
      </div>
    </section>
  );

  return (
    <>
    <main
      className="
        min-h-screen
        bg-[#09090b]
        px-6
        py-16
        text-white
      "
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <h1
            className="
              mt-0
              text-4xl
              font-semibold
              tracking-tight
              sm:text-5xl
            "
          >
            {isFreePlanLanding
              ? t?.plansLandingTitle ?? "Planes LeadGenPro"
              : t?.title ?? "Precios"}
          </h1>

          <p
            className="
              mt-4
              text-base
              leading-7
              text-white/50
            "
          >
            {t?.subtitle ??
            "Elige el plan que mejor se adapte a tu estrategia de prospección y crecimiento."}
          </p>
        </div>

        {isFreePlanLanding ? creditPacksSection : null}

        <section className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
          {isFreePlanLanding && (
            <h2 className="mb-8 text-center text-2xl font-semibold text-white">
              {t?.subscriptionPlans ?? "Planes de suscripción"}
            </h2>
          )}
          <div className="grid gap-6 lg:grid-cols-3">
          <PricingCard
            plan="free"
            name={planDisplayNames.free}
            intervalPrices={intervalPricesForPlan("free")}
            description={
              t?.plans?.free?.description ??
              "Acceso a toda la experiencia funcional de LeadGenPro. Capacidad operativa condicionada por los créditos disponibles."
            }
            features={
              t?.features?.free ?? [
                "Experiencia funcional completa: Dashboard, Lead Finder, Lead Generator, Prospect Profile, empresas, mercados, campañas, email, WhatsApp, workflows, estadísticas y asistente de IA.",
                "Todos los módulos disponibles desde el primer día, sin bloqueos por plan.",
                "Capacidad operativa condicionada por los créditos disponibles y las reglas de consumo vigentes."
              ]
            }
            buttonLabel={
              isFreePlanLanding
                ? t?.plans?.free?.button ?? "Plan actual"
                : t?.freePlanAction ?? "Ver opciones"
            }
            disabled={isFreePlanLanding}
            locale={locale}
            onAction={() => {
              if (!isFreePlanLanding) {
                router.push(`/${locale}/planes`);
              }
            }}
          />

          <PricingCard
            plan="pro"
            name={planDisplayNames.pro}
            intervalPrices={intervalPricesForPlan("pro")}
            description={
              t?.plans?.pro?.description ??
              "Toda la experiencia funcional de LeadGenPro con capacidad operativa superior a Free."
            }
            features={
              t?.features?.pro ?? [
                "Experiencia funcional completa: Dashboard, Lead Finder, Lead Generator, Prospect Profile, empresas, mercados, campañas, email, WhatsApp, workflows, estadísticas y asistente de IA.",
                "Todos los módulos disponibles desde el primer día, sin bloqueos por plan.",
                "Capacidad operativa superior a Free, condicionada por los créditos disponibles y las reglas de consumo vigentes."
              ]
            }
            highlighted
            buttonLabel={
              loadingPlan === "pro"
                ? t?.connecting ?? "Conectando..."
                : t?.plans?.pro?.button ?? "Elegir LeadGenPro Plus"
            }
            disabled={loadingPlan === "pro"}
            locale={locale}
            onAction={() => {
              handleCheckout("pro");
            }}
          />

          <PricingCard
            plan="premium"
            name={planDisplayNames.premium}
            intervalPrices={intervalPricesForPlan("premium")}
            description={
              t?.plans?.premium?.description ??
              "Toda la experiencia funcional de LeadGenPro con la mayor capacidad operativa y escalabilidad."
            }
            features={
              t?.features?.premium ?? [
                "Experiencia funcional completa: Dashboard, Lead Finder, Lead Generator, Prospect Profile, empresas, mercados, campañas, email, WhatsApp, workflows, estadísticas y asistente de IA.",
                "Todos los módulos disponibles desde el primer día, sin bloqueos por plan.",
                "Mayor capacidad operativa y escalabilidad, condicionada por los créditos disponibles y las reglas de consumo vigentes."
              ]
            }
            buttonLabel={
              loadingPlan === "premium"
                ? t?.connecting ?? "Conectando..."
                : t?.plans?.premium?.button ?? "Elegir LeadGenPro Elite"
            }
            disabled={loadingPlan === "premium"}
            locale={locale}
            onAction={() => {
              handleCheckout("premium");
            }}
          />
          </div>
        </section>

        {!isFreePlanLanding ? creditPacksSection : null}
      </div>
    </main>
    </>
  );
}
