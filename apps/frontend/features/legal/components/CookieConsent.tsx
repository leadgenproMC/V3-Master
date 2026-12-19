"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { Locale } from "@/core/i18n/config";

interface CookieConsentProps {
  locale: Locale;
}

const STORAGE_KEY = "leadgenpro-cookie-consent";

type ConsentValue =
  | "accepted"
  | "declined"
  | "customized";

const translations: Record<
  Locale,
  {
    dialog: string;
    body: string;
    cookiePolicy: string;
    accept: string;
    decline: string;
    adjust: string;
    preferencesTitle: string;
    necessary: string;
    necessaryDesc: string;
    optional: string;
    optionalDesc: string;
    alwaysActive: string;
    save: string;
  }
> = {
  es: {
    dialog: "Preferencias de cookies",
    body: "Utilizamos cookies para garantizar el funcionamiento de LeadGenPro y mejorar tu experiencia.",
    cookiePolicy: "Política de cookies",
    accept: "Aceptar",
    decline: "Declinar",
    adjust: "Ajustar",
    preferencesTitle: "Preferencias de cookies",
    necessary: "Cookies necesarias",
    necessaryDesc: "Necesarias para que LeadGenPro funcione correctamente.",
    optional: "Cookies opcionales",
    optionalDesc: "Tecnologías adicionales que requieren tu consentimiento.",
    alwaysActive: "Siempre activas",
    save: "Guardar preferencias",
  },
  en: {
    dialog: "Cookie preferences",
    body: "We use cookies to ensure LeadGenPro works properly and to improve your experience.",
    cookiePolicy: "Cookie policy",
    accept: "Accept",
    decline: "Decline",
    adjust: "Adjust",
    preferencesTitle: "Cookie preferences",
    necessary: "Necessary cookies",
    necessaryDesc: "Required for LeadGenPro to function correctly.",
    optional: "Optional cookies",
    optionalDesc: "Additional technologies that require your consent.",
    alwaysActive: "Always active",
    save: "Save preferences",
  },
  it: {
    dialog: "Preferenze cookie",
    body: "Utilizziamo i cookie per garantire il corretto funzionamento di LeadGenPro e migliorare la tua esperienza.",
    cookiePolicy: "Informativa cookie",
    accept: "Accetta",
    decline: "Rifiuta",
    adjust: "Regola",
    preferencesTitle: "Preferenze cookie",
    necessary: "Cookie necessari",
    necessaryDesc: "Necessari per il corretto funzionamento di LeadGenPro.",
    optional: "Cookie opzionali",
    optionalDesc: "Tecnologie aggiuntive che richiedono il tuo consenso.",
    alwaysActive: "Sempre attivi",
    save: "Salva preferenze",
  },
};

export function CookieConsent({
  locale,
}: CookieConsentProps) {
  const t = translations[locale] ?? translations.es;

  const [visible, setVisible] = useState(false);
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    const consent = window.localStorage.getItem(STORAGE_KEY);

    if (!consent) {
      setVisible(true);
    }
  }, []);

  function saveConsent(value: ConsentValue) {
    window.localStorage.setItem(STORAGE_KEY, value);
    setVisible(false);
    setAdjusting(false);
  }

  if (!visible) {
    return null;
  }

  return (
    <aside
      role="dialog"
      aria-label={t.dialog}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-700 bg-zinc-950 shadow-2xl"
    >
      <div className="mx-auto max-w-6xl px-6 py-5">

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

          <div className="max-w-2xl">
            <p className="text-sm leading-6 text-zinc-300">
              {t.body}
            </p>

            <Link
              href={`/${locale}/legal/cookies`}
              className="mt-2 inline-block text-sm text-zinc-400 underline underline-offset-4 transition hover:text-white"
            >
              {t.cookiePolicy}
            </Link>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">

            <button
              type="button"
              onClick={() => saveConsent("accepted")}
              className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              {t.accept}
            </button>

            <button
              type="button"
              onClick={() => saveConsent("declined")}
              className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-zinc-500"
            >
              {t.decline}
            </button>

            <button
              type="button"
              onClick={() => setAdjusting((value) => !value)}
              className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-zinc-500"
            >
              {t.adjust}
            </button>

          </div>
        </div>

        {adjusting && (
          <div className="mt-5 border-t border-zinc-800 pt-5">

            <h2 className="text-sm font-semibold text-white">
              {t.preferencesTitle}
            </h2>

            <div className="mt-4 space-y-4 text-sm text-zinc-400">

              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="font-medium text-zinc-200">
                    {t.necessary}
                  </p>

                  <p className="mt-1">
                    {t.necessaryDesc}
                  </p>
                </div>

                <span className="text-xs text-zinc-500">
                  {t.alwaysActive}
                </span>
              </div>

              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="font-medium text-zinc-200">
                    {t.optional}
                  </p>

                  <p className="mt-1">
                    {t.optionalDesc}
                  </p>
                </div>
              </div>

            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => saveConsent("customized")}
                className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                {t.save}
              </button>
            </div>

          </div>
        )}

      </div>
    </aside>
  );
}
