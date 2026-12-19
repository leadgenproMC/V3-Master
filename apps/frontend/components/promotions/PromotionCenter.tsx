"use client";

import type {
  ActivePromotion,
} from "@/promotions/types/active-promotion.types";


interface PromotionCenterProps {
  promotion: ActivePromotion | null;
}


export default function PromotionCenter({
  promotion,
}: PromotionCenterProps) {

  if (
    !promotion ||
    !promotion.eligible
  ) {
    return null;
  }


  return (
    <section
      className="
        rounded-2xl
        border
        border-[#6000fc]/30
        bg-[#6000fc]/10
        p-6
      "
    >

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <p className="text-xs font-semibold uppercase tracking-widest text-[#a78bfa]">
            Promoción activa
          </p>

          <h2 className="mt-2 text-xl font-semibold text-white">
            {promotion.code ?? "Oferta especial"}
          </h2>

          {promotion.monthlyCredits !== undefined && (
            <p className="mt-2 text-sm text-zinc-300">
              {promotion.monthlyCredits} créditos mensuales
              {promotion.durationMonths !== undefined &&
                ` durante ${promotion.durationMonths} meses`}
            </p>
          )}

        </div>

        {promotion.expiresAt && (
          <div className="text-sm text-zinc-400">
            Disponible hasta{" "}
            {new Date(
              promotion.expiresAt
            ).toLocaleDateString("es-ES")}
          </div>
        )}

      </div>

    </section>
  );
}
