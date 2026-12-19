"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Languages } from "lucide-react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

const LEADGENPRO_ISOTIPO =
  "https://res.cloudinary.com/dekh6hwys/image/upload/v1782554834/Lead-gen-pro-logo-192_ewpdap.png";

interface AuthLayoutProps {
  children: React.ReactNode;
  locale: string;
}

const languageLabels: Record<Locale, string> = {
  es: "Español",
  en: "English",
  it: "Italiano",
};

export default function AuthLayout({
  children,
  locale,
}: AuthLayoutProps) {
  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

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

  const languageLabels =
    dictionary?.nav?.languageNames || {
      es: "Español",
      en: "English",
      it: "Italiano",
    };

  const handleLangChange = (newLocale: string) => {
    const newPathname = pathname.replace(`/${locale}`, `/${newLocale}`);
    router.push(newPathname);
    setLangMenuOpen(false);
  };

  return (
    <div
      className="
        flex
        min-h-screen
        flex-col
        bg-[#09090b]
        text-white
      "
    >
      <header
        className="
          fixed
          inset-x-0
          top-0
          z-40
          h-14
          bg-[#09090b]
          border-b
          border-white/5
        "
      >
        <div
          className="
            flex
            h-full
            items-center
            justify-between
            px-4
            sm:px-6
          "
        >
          <Link
            href={`/${locale}/workspace`}
            aria-label="LeadGenPro - Generator Leads"
            className="
              flex
              items-center
              gap-2
            "
          >
            <div
              className="
                flex
                h-8
                w-8
                shrink-0
                items-center
                justify-center
              "
            >
              <img
                src={LEADGENPRO_ISOTIPO}
                alt="LeadGenPro"
                className="
                  h-8
                  w-8
                  object-contain
                "
              />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white sm:text-base">
              LeadGenPro
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href={`/${locale}/como-funciona`}
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-200 sm:text-base"
            >
              {dictionary?.nav?.howItWorks || "Cómo funciona"}
            </Link>

            <div className="relative group">
              <button
                type="button"
                aria-label={dictionary?.nav?.ariaLanguageSwitcher || "Cambiar idioma"}
                aria-expanded={langMenuOpen}
                onClick={() => {
                  setLangMenuOpen((current) => !current);
                }}
                className="
                  flex
                  h-9
                  w-9
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  text-white/60
                  transition-all
                  duration-200
                  hover:border-white/20
                  hover:bg-white/[0.06]
                  hover:text-white
                "
              >
                <Languages size={18} strokeWidth={1.5} />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-28 rounded-lg border border-white/10 bg-zinc-950 p-1 shadow-2xl z-50">
                  {Object.entries(languageLabels).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleLangChange(code)}
                      className="flex w-full items-center gap-3 px-3 py-2 text-sm text-white hover:bg-white/[0.05] transition-colors"
                    >
                      {locale === code && (
                        <span className="w-4 h-4 shrink-0 rounded-full bg-[#6000FC] flex items-center justify-center">
                          <span className="text-[10px] text-white">✓</span>
                        </span>
                      )}
                      {String(label)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div
        className="
          flex-1
          pt-14
          px-4
          sm:px-6
          lg:px-8
        "
      >
        {children}
      </div>
    </div>
  );
}
