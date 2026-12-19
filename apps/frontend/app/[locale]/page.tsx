import Link from "next/link";
import { CookieConsent } from "@/features/legal/components/CookieConsent";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

interface HomePageProps {
  params: Promise<{
    locale: Locale;
  }>;
}

export default async function HomePage({
  params,
}: HomePageProps) {
  const { locale } = await params;

  const dictionary = await getDictionary(locale);

  return (
    <main className="min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100">

      <section className="mx-auto flex min-h-[calc(100vh-72px)] max-w-6xl items-center px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid w-full items-center gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-20">

          {/* COLUMNA IZQUIERDA */}
          <div className="max-w-xl">

            <h1 className="h1-brand">
              {dictionary.landing.heroTitle}
            </h1>

            <p className="subtitle-brand mt-6 max-w-lg">
              {dictionary.landing.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">

              <Link
                href={`/${locale}/registro`}
                className="btn-brand-primary w-full sm:w-auto"
              >
                {dictionary.landing.register}
              </Link>

              <Link
                href={`/${locale}/login`}
                className="btn-brand-outline w-full sm:w-auto"
              >
                {dictionary.landing.existingAccount}
              </Link>

            </div>

          </div>

          {/* COLUMNA DERECHA — Video SaaS */}
          <div className="relative mt-2 w-full sm:mt-0">

            <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl h-[13.5cm] w-full">

<video
              src="https://res.cloudinary.com/dekh6hwys/video/upload/v1794547251/lead-generation_find-leads_b2b-prospecting.mp4_dpbxkq.mp4"
              className="w-full h-full object-cover"
              autoPlay
              loop
              muted
              playsInline
            />

            </div>

          </div>

        </div>
      </section>

      <CookieConsent locale={locale} />
    </main>
  );
}

