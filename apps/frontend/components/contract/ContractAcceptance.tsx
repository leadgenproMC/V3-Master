"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";

interface ContractAcceptanceProps {
  plan: string;
  interval: string;
  contractVersion: string;
  contractLanguage: string;
  planData: {
    name: string;
    intervalLabel: string;
  };
  dictionary?: {
    acceptanceRecord?: string;
    backToPricing?: string;
    acceptAndContinue?: string;
  };
}

export default function ContractAcceptance({
  plan,
  interval,
  contractVersion,
  contractLanguage,
  planData,
  dictionary,
}: ContractAcceptanceProps) {
  const router = useRouter();
  const params = useParams();

  const locale =
    typeof params.locale === "string"
      ? params.locale
      : "es";

  const [accepted, setAccepted] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptedSuccess, setAcceptedSuccess] = useState(false);

  async function handleAccept() {
    setAcceptError(null);

    try {
      setAccepting(true);

      const response = await fetch("/api/contract-acceptance/send-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan,
          interval,
          contractVersion,
          contractLanguage,
          accepted: true,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Failed to accept contract");
      }

      setAcceptedSuccess(true);

      setTimeout(() => {
        router.push(`/${locale}/checkout?plan=${plan}&interval=${interval}`);
      }, 1500);
    } catch (error) {
      console.error("Contract acceptance error:", error);
      setAcceptError(
        error instanceof Error
          ? error.message
          : "Failed to accept contract"
        );
    } finally {
      setAccepting(false);
    }
  }

  const tA = dictionary ?? {};

  return (
    <div className="mt-12 border-t border-white/10 pt-8">
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6">
        <h3 className="text-lg font-semibold text-white mb-4">
          {tA?.acceptanceRecord ?? "Registro de aceptación"}
        </h3>
        <p className="text-sm text-zinc-400 mb-6">
          Al continuar con la suscripción, el cliente acepta expresamente el presente contrato de servicio.
          El contrato no se considera aceptado meramente por haberlo abierto o descargado.
        </p>

        {acceptedSuccess ? (
          <div className="rounded-lg bg-green-500/10 p-4 text-green-400 mb-4">
            <p className="text-sm font-medium">
              ¡Contrato aceptado! Se ha enviado por email. Redirigiendo a la suscripción...
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="accept-contract"
                checked={accepted}
                onChange={() => setAccepted(!accepted)}
                className="w-5 h-5 text-[#6000FC] border-white/30 rounded focus:ring-[#6000FC] bg-white/[0.02]"
              />
              <label htmlFor="accept-contract" className="text-sm text-white/80 leading-relaxed">
                He leído y acepto el Contrato de Servicio de LeadGenPro V3 ({planData.name}, {planData.intervalLabel})
              </label>
            </div>

            {acceptError && (
              <p className="text-sm text-red-400 mt-3">
                {acceptError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mt-6">
              <a
                href={`/${locale}/precios`}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-6 py-3 text-sm font-medium text-white hover:bg-white/[0.05] transition-colors"
              >
                ← {tA?.backToPricing ?? "Volver a precios"}
              </a>
              <button
                onClick={handleAccept}
                disabled={!accepted || accepting || acceptedSuccess}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6000FC] px-6 py-3 text-sm font-medium text-white hover:bg-[#6000FC]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {accepting ? "Procesando..." : tA?.acceptAndContinue ?? "Aceptar"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
