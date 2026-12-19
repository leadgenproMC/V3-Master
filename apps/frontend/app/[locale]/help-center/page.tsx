"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

interface HelpCenterDictionary {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  general: string;
  generalDesc: string;
  account: string;
  accountDesc: string;
  billing: string;
  billingDesc: string;
  workspace: string;
  workspaceDesc: string;
  credits: string;
  creditsDesc: string;
  ai: string;
  aiDesc: string;
  contactNote: string;
  contactNoteB2C: string;
  contactNoteB2B: string;
}

interface HelpCenterProps {
  params: Promise<{
    locale: string;
  }>;
}

export default function HelpCenterPage({
  params,
}: HelpCenterProps) {
  const [dictionary, setDictionary] =
    useState<HelpCenterDictionary | null>(null);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const {
          locale,
        } = await params;
        const dict = await getDictionary(locale as Locale);
      if (mounted) {
        setDictionary(dict.helpCenter as HelpCenterDictionary);
      }
      } catch {
        // Ignore dictionary errors
      }

      if (mounted) {
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, [params]);

  const dict = dictionary ?? {
    title: "Centro de ayuda",
    subtitle: "Respuestas frecuentes sobre LeadGenPro",
    searchPlaceholder: "Buscar en el centro de ayuda...",
    general: "General",
    generalDesc: "Preguntas frecuentes sobre el uso de la plataforma",
    account: "Cuenta y perfil",
    accountDesc: "Gestión de datos personales, avatar y preferencias",
    billing: "Facturación y planes",
    billingDesc: "Información sobre precios, planes y pagos",
    workspace: "Workspaces",
    workspaceDesc: "Creación, administración y membresía de workspaces",
    credits: "Créditos",
    creditsDesc: "Consumo, obtención y saldo de créditos",
    ai: "Asistente de IA",
    aiDesc: "Uso del motor de IA y capacidades disponibles",
    contactNote: "¿No encuentras lo que buscas?",
    contactNoteB2C: "Para soporte personal, accede a tu cuenta y usa el botón de ayuda en el perfil.",
    contactNoteB2B: "Para soporte organizacional, contacta al administrador de tu workspace activo.",
  };

  const sections = [
    {
      key: "general",
      title: dict.general,
      desc: dict.generalDesc,
      icon: "help",
    },
    {
      key: "account",
      title: dict.account,
      desc: dict.accountDesc,
      icon: "user",
    },
    {
      key: "billing",
      title: dict.billing,
      desc: dict.billingDesc,
      icon: "credit-card",
    },
    {
      key: "workspace",
      title: dict.workspace,
      desc: dict.workspaceDesc,
      icon: "layout",
    },
    {
      key: "credits",
      title: dict.credits,
      desc: dict.creditsDesc,
      icon: "coin",
    },
    {
      key: "ai",
      title: dict.ai,
      desc: dict.aiDesc,
      icon: "sparkles",
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8 xl:px-16">
        <div className="mx-auto w-full max-w-[1800px]">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold mb-2">
              {dict.title}
            </h1>
            <p className="text-white/40">
              {dict.subtitle}
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-6">
            <div className="relative mb-6">
              <input
                type="text"
                placeholder={dict.searchPlaceholder}
                className="
                  w-full
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-4
                  py-2.5
                  text-sm
                  text-white
                  focus:border-[#6000FC]
                  focus:outline-none
                  pr-10
                "
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sections.map((section) => (
                <Link
                  key={section.key}
                  href={`/[locale]/settings`}
                  className="
                    flex
                    items-center
                    gap-3
                    rounded-lg
                    border
                    border-white/10
                    bg-white/[0.03]
                    px-4
                    py-3.5
                    text-left
                    transition
                    hover:border-white/20
                    hover:bg-white/[0.06]
                    hover:text-white
                  "
                >
                  <div className="flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-white/60">
                    <span className="text-xs">{section.icon}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-white">
                      {section.title}
                    </h3>
                    <p className="text-xs text-white/40 mt-0.5">
                      {section.desc}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8 rounded-lg border border-white/10 bg-white/[0.03] p-6">
            <h3 className="text-sm font-medium text-white mb-3">
              {dict.contactNote}
            </h3>
            <div className="space-y-2">
              <p className="text-sm text-white">
                {dict.contactNoteB2C}
              </p>
              <p className="text-sm text-white">
                {dict.contactNoteB2B}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
