"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface CheckoutDictionary {
  checkout?: {
    title?: string;
    subtitle?: string;
    pendingConfirmation?: string;
    success?: string;
    paymentMethod?: string;
  };
  paymentMethod?: {
    success?: string;
    paymentSuccess?: string;
    paymentSuccessDesc?: string;
    paymentCancelled?: string;
    paymentCancelledDesc?: string;
  };
  legal?: {
    backToPlatform?: string;
  };
  billing?: {
    paymentSecure?: string;
  };
}

interface SuccessPageClientProps {
  locale: string;
  dictionary: CheckoutDictionary;
}

export default function SuccessPageClient({ locale, dictionary }: SuccessPageClientProps) {
  const [status, setStatus] = useState<"loading" | "confirmed" | "pending" | "failed" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function checkStatus() {
      setStatus("loading");

      // Buscar cualquier operación pendiente en sessionStorage
      let operationId: string | null = null;
      let paymentIntentId: string | null = null;
      let subscriptionId: string | null = null;

      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key || !key.startsWith("checkout_operation_")) continue;

        try {
          const stored = JSON.parse(sessionStorage.getItem(key) || "{}");
          if (
            stored &&
            stored.operationId &&
            (stored.status === "pending" || stored.status === "prepared")
          ) {
            operationId = stored.operationId;
            paymentIntentId = stored.paymentIntentId ?? null;
            subscriptionId = stored.subscriptionId ?? null;
            break;
          }
        } catch {
          // Ignorar datos corruptos en sessionStorage
        }
      }

      // Construir URL de consulta al endpoint de estado del servidor
      const url = new URL("/api/billing/checkout-status", window.location.origin);
      if (paymentIntentId) url.searchParams.set("paymentIntentId", paymentIntentId);
      if (subscriptionId) url.searchParams.set("subscriptionId", subscriptionId);
      if (operationId) url.searchParams.set("operationId", operationId);

      try {
        const response = await fetch(url.toString(), {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (response.status === 404) {
          if (!cancelled) {
            setStatus("pending");
          }
          return;
        }

        if (!response.ok) {
          if (!cancelled) {
            setStatus("error");
            setError("Error al consultar el estado del pago.");
          }
          return;
        }

        const data = await response.json();

        if (!cancelled) {
          if (data.status === "confirmed") {
            setStatus("confirmed");
          } else if (data.status === "failed") {
            setStatus("failed");
          } else {
            setStatus("pending");
          }
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setError("Error de red al consultar el estado del pago.");
        }
      }
    }

    checkStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  const tBilling = dictionary?.billing ?? {};

  const tSuccess = dictionary?.paymentMethod?.paymentSuccess ?? dictionary?.checkout?.success ?? "Pago realizado con éxito";
  const tSuccessDesc = dictionary?.paymentMethod?.paymentSuccessDesc ?? "Tu pago se ha procesado correctamente.";
  const tCancelled = dictionary?.paymentMethod?.paymentCancelled ?? dictionary?.checkout?.success ?? "Pago cancelado";
  const tCancelledDesc = dictionary?.paymentMethod?.paymentCancelledDesc ?? dictionary?.checkout?.success ?? "No se ha realizado ningún cobro.";
  const tBackToPlatform = dictionary?.legal?.backToPlatform ?? "Volver a la plataforma";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 pt-20 lg:ml-20">
      <div className="max-w-lg mx-auto px-4 py-8">
        {status === "loading" && (
          <div className="text-center py-20">
            <p className="text-zinc-400 animate-pulse">{tBilling?.paymentSecure ?? "Verificando estado del pago..."}</p>
          </div>
        )}

        {status === "confirmed" && (
          <div className="text-center py-20">
            <div className="w-12 h-12 rounded-full bg-green-500 mx-auto mb-4 flex items-center justify-center">
              <span className="text-white text-xl">✓</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{tSuccess}</h1>
            <p className="text-zinc-400 mb-6">{tSuccessDesc}</p>
            <Link
              href="/dashboard"
              className="inline-block bg-[#6000FC] px-6 py-2 rounded-md text-white font-medium hover:bg-[#6000FC]/90 transition"
            >
              {tBackToPlatform}
            </Link>
          </div>
        )}

        {status === "pending" && (
          <div className="text-center py-20">
            <div className="w-12 h-12 rounded-full bg-[#6000FC] mx-auto mb-4 flex items-center justify-center animate-pulse">
              <span className="text-white text-xl">⟳</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{dictionary?.checkout?.pendingConfirmation ?? "Pendiente de confirmación"}</h1>
            <p className="text-zinc-400 mb-6">
              El pago está siendo procesado. Verificando el estado con el servidor...
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-block bg-[#6000FC] px-6 py-2 rounded-md text-white font-medium hover:bg-[#6000FC]/90 transition"
            >
              Revisar estado
            </button>
          </div>
        )}

        {status === "failed" && (
          <div className="text-center py-20">
            <div className="w-12 h-12 rounded-full bg-red-500 mx-auto mb-4 flex items-center justify-center">
              <span className="text-white text-xl">✗</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">{tCancelled}</h1>
            <p className="text-zinc-400 mb-6">{tCancelledDesc}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-block bg-[#6000FC] px-6 py-2 rounded-md text-white font-medium hover:bg-[#6000FC]/90 transition"
            >
              Intentar de nuevo
            </button>
          </div>
        )}

        {status === "error" && (
          <div className="text-center py-20">
            <div className="w-12 h-12 rounded-full bg-red-500 mx-auto mb-4 flex items-center justify-center">
              <span className="text-white text-xl">⚠</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Error</h1>
            <p className="text-zinc-400 mb-6">{error || "Error al consultar el estado del pago."}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-block bg-[#6000FC] px-6 py-2 rounded-md text-white font-medium hover:bg-[#6000FC]/90 transition"
            >
              Reintentar
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
