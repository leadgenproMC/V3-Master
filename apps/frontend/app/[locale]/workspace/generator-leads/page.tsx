import { redirect } from "next/navigation";

interface GeneratorLeadsShortcutProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function GeneratorLeadsShortcut({
  params,
}: GeneratorLeadsShortcutProps) {
  const { locale } = await params;

  redirect(`/${locale}/workspace`);
}
