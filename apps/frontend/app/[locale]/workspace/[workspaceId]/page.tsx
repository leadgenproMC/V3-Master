import { redirect } from "next/navigation";

export default async function WorkspaceIndexPage({
  params,
}: {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}) {
  const { locale, workspaceId } = await params;

  redirect(`/${locale}/workspace/${workspaceId}/dashboard`);
}
