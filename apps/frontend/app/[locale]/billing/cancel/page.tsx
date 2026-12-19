import { getDictionary } from "@/core/i18n/get-dictionary";
import type { Locale } from "@/core/i18n/config";
import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";
import CancelPageClient from "./CancelPageClient";

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function BillingCancelPage({ params }: PageProps) {
  const { locale } = await params;
  const dictionary = await getDictionary(locale as Locale);

  return (
    <>
      <WorkspaceHeader locale={locale} user={undefined} workspaceId="" />
      <WorkspaceSidebar locale={locale} workspaceId="" />
      <main className="min-h-screen bg-zinc-950 text-zinc-100 pt-20 lg:ml-20">
        <CancelPageClient locale={locale} dictionary={dictionary} />
      </main>
    </>
  );
}
