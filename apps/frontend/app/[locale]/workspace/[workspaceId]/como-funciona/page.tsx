import { notFound } from "next/navigation";

import {
  getDictionary,
  type HowItWorksDictionary,
} from "@/core/i18n/get-dictionary";
import { locales, type Locale } from "@/core/i18n/config";
import HowItWorksPresentation from "@/features/how-it-works/components/HowItWorksPresentation";

interface HowItWorksPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function HowItWorksPage({
  params,
}: HowItWorksPageProps) {
  const { locale, workspaceId } = await params;

  if (!locales.some((supportedLocale) => supportedLocale === locale)) {
    notFound();
  }

  const typedLocale = locale as Locale;
  const dictionary = await getDictionary(typedLocale);

  return (
    <HowItWorksPresentation
      copy={dictionary.howItWorks as HowItWorksDictionary}
      locale={typedLocale}
      workspaceId={workspaceId}
    />
  );
}
