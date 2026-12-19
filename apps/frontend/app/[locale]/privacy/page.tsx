import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import AuthLayout from "@/components/layout/AuthLayout";

interface PrivacyPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function PrivacyPage({
  params,
}: PrivacyPageProps) {
  const { locale } = await params;
  const dictionary = await getDictionary(locale as Locale);
  const t = dictionary?.privacy ?? {};

  return (
    <AuthLayout locale={locale}>
      <div className="max-w-4xl mx-auto py-12 px-4 text-white">
        <div className="mb-8 border-b border-white/10 pb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded bg-[#6000FC] flex items-center justify-center text-white text-sm font-bold">
              LG
            </div>
            <span className="text-sm font-medium text-zinc-400">LeadGenPro V3</span>
          </div>

          <h1 className="text-2xl font-bold text-white mb-2">
            {t?.title ?? "Política de Datos y Privacidad"}
          </h1>

          <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
            <span>
              {t?.version}: 1.0-2026
            </span>
            <span>
              {t?.effectiveDate}: 12 de noviembre de 2026
            </span>
            <span>
              {t?.language}: {locale.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="space-y-6">
          <section className="mb-6">
            <h2 className="text-lg font-semibold text-white mb-2">
              {t?.intro?.split(".")[0] ?? "Política de Datos y Privacidad"}
            </h2>
            <p className="text-white/80 leading-relaxed">
              {t?.intro ??
              "Esta política explica cómo LeadGenPro V3 recopila, utiliza, protege y no comercializa tus datos. Es la política única que rige todos los contratos de servicio de la plataforma."}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.philosophy}
            </h3>
            <p className="text-white/80 leading-relaxed font-bold">
              {t?.philosophyText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.dataWeCollect}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.dataWeCollectText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.dataCategories}
            </h3>
            <ul className="list-disc list-inside text-white/80 leading-relaxed space-y-2">
              <li>
                <span className="font-medium">{t?.customerProvided}:</span> {t?.customerProvidedDesc}
              </li>
              <li>
                <span className="font-medium">{t?.customerGenerated}:</span> {t?.customerGeneratedDesc}
              </li>
              <li>
                <span className="font-medium">{t?.operationalData}:</span> {t?.operationalDataDesc}
              </li>
              <li>
                <span className="font-medium">{t?.thirdPartyData}:</span> {t?.thirdPartyDataDesc}
              </li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.purposes}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.purposesText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2 font-bold">
              {t?.noSale}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.noSaleText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.aiUse}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.aiUseText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.retention}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.retentionText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.export}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.exportText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.legalDisclosure}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.legalDisclosureText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.thirdParties}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.thirdPartiesText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.yourRights}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.yourRightsText}
            </p>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {t?.contact}
            </h3>
            <p className="text-white/80 leading-relaxed">
              {t?.contactText}
            </p>
          </section>

          <p className="text-xs text-zinc-500 mt-8 border-t border-white/10 pt-4">
            {t?.lastUpdated}: 12 de noviembre de 2026
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
