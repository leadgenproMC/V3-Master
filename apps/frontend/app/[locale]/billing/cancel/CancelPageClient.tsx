"use client";

import Link from "next/link";

interface CheckoutDictionary {
  checkout?: {
    success?: string;
  };
  paymentMethod?: {
    success?: string;
    paymentCancelled?: string;
    paymentCancelledDesc?: string;
  };
  legal?: {
    backToPlatform?: string;
  };
}

interface CancelPageClientProps {
  locale: string;
  dictionary: CheckoutDictionary;
}

export default function CancelPageClient({ locale, dictionary }: CancelPageClientProps) {
  const tCancelled = dictionary?.paymentMethod?.paymentCancelled ?? "Pago cancelado";
  const tCancelledDesc = dictionary?.paymentMethod?.paymentCancelledDesc ?? "No se ha realizado ningún cobro. Puedes intentarlo de nuevo cuando quieras.";
  const tBackToPlatform = dictionary?.legal?.backToPlatform ?? "Volver a la plataforma";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 pt-20 lg:ml-20">
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="text-center py-20">
          <div className="w-12 h-12 rounded-full bg-zinc-800 mx-auto mb-4 flex items-center justify-center border border-zinc-600">
            <span className="text-zinc-400 text-xl">✗</span>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">{tCancelled}</h1>
          <p className="text-zinc-400 mb-6">{tCancelledDesc}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="inline-block bg-[#6000FC] px-6 py-2 rounded-md text-white font-medium hover:bg-[#6000FC]/90 transition"
            >
              Intentar de nuevo
            </button>
            <Link
              href="/dashboard"
              className="inline-block px-6 py-2 rounded-md text-white font-medium hover:bg-zinc-800 transition"
            >
              {tBackToPlatform}
            </Link>
          </div>
          <p className="mt-6 text-xs text-zinc-500">
            La operación se mantiene en estado pendiente. Puedes reintentar el pago sin riesgo de doble cobro.
          </p>
        </div>
      </div>
    </main>
  );
}
