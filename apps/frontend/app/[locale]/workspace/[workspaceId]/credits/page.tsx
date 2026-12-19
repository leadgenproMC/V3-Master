import { redirect } from "next/navigation";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import {
  getServerContext,
} from "@/core/context/server-context";

import CreditsPageClient from "@/features/credits/components/CreditsPageClient";

interface CreditsPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function CreditsPage({
  params,
}: CreditsPageProps) {
  const {
    locale,
    workspaceId,
  } = await params;

  const context =
    await getServerContext(workspaceId);

  const dictionary =
    await getDictionary(
      locale as "es" | "en" | "it",
    );

  return (
    <CreditsPageClient
      locale={locale}
      workspaceId={context.workspaceId}
      creditsDict={dictionary.credits}
      commonDict={dictionary.common}
    />
  );
}
