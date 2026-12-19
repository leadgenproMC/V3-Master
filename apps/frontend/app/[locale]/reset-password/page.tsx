import ResetPasswordForm from "@/components/auth/reset-password-form";

import type { Locale } from "@/core/i18n/config";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{
    locale: Locale;
  }>;
}) {
  const { locale } = await params;

  return <ResetPasswordForm locale={locale} />;
}
