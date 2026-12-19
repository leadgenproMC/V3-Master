"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

interface WorkspaceFooterProps {
  locale: string;
}

export default function WorkspaceFooter({
  locale,
}: WorkspaceFooterProps) {
  const [dictionary, setDictionary] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    let mounted = true;
    getDictionary(locale as Locale).then((dict) => {
      if (mounted) setDictionary(dict);
    });
    return () => { mounted = false; };
  }, [locale]);

  const legal = dictionary?.legal;
  const contact = dictionary?.contact;
  return (
    <footer
      className="
        border-t
        border-white/[0.06]
        bg-[#09090b]
        px-6
        py-5
        sm:px-10
        lg:px-14
        xl:px-16
      "
    >
      <div
        className="
          flex
          w-full
          flex-col
          sm:flex-row
          gap-3
          sm:gap-6
          text-xs
          text-white/40
          items-start
          sm:items-center
          justify-between
        "
      >
        <span>
          {dictionary?.brand?.name ?? "LeadGenPro"}. {dictionary?.legal?.copyright ?? "Rights reserved"}. © {new Date().getFullYear()}
        </span>

        <div
          className="
          flex
          flex-wrap
          items-start
          gap-6
          text-xs
          text-white/40
          "
        >
          <nav
            className="
            flex
            flex-wrap
            items-center
            gap-x-5
            gap-y-2
            "
          >
            <Link
              href={`/${locale}/legal/aviso-legal`}
              className="transition hover:text-white/70"
            >
              {legal?.notice || ""}
            </Link>

            <Link
              href={`/${locale}/legal/privacidad`}
              className="transition hover:text-white/70"
            >
              {legal?.privacy || ""}
            </Link>

            <Link
              href={`/${locale}/legal/cookies`}
              className="transition hover:text-white/70"
            >
              {legal?.cookies || ""}
            </Link>

            <Link
              href={`/${locale}/legal/terminos`}
              className="transition hover:text-white/70"
            >
              {legal?.terms || ""}
            </Link>

            <Link
              href={`/${locale}/legal/propiedad-intelectual`}
              className="transition hover:text-white/70"
            >
              {legal?.intellectualProperty || ""}
            </Link>

            <Link
              href="https://wa.me/34600319713"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-white/70"
            >
              Contacto
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
