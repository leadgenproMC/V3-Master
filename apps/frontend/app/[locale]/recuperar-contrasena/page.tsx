import RecoveryRequestForm from "@/components/auth/RecoveryRequestForm";
import type { Locale } from "@/core/i18n/config";
export default async function RecoveryRequestPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  return <RecoveryRequestForm locale={locale} />;
}