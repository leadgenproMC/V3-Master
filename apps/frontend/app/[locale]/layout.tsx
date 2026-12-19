import {
  notFound,
} from "next/navigation";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import {
  locales,
} from "@/core/i18n/config";

import PlatformLayout from "@/components/layout/PlatformLayout";
import ThemeInitializer from "@/core/theme/theme-initializer";
import WorkspaceFooter from "@/features/layout/components/WorkspaceFooter";


export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{
    locale: string;
  }>;
}) {

  const {
    locale,
  } = await params;


  if (
    !locales.includes(
      locale as any,
    )
  ) {

    notFound();

  }


  await getDictionary(
    locale as any,
  );


  return (
    <ThemeInitializer>
      <PlatformLayout locale={locale}>
        {children}
      </PlatformLayout>
      <WorkspaceFooter locale={locale} />
    </ThemeInitializer>
  );
}
