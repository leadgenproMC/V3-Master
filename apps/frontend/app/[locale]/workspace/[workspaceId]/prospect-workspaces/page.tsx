import { redirect } from "next/navigation";

interface ProspectWorkspacesPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function ProspectWorkspacesPage({
  params,
}: ProspectWorkspacesPageProps) {
  const { locale, workspaceId } = await params;

  redirect(`/${locale}/workspace/${workspaceId}`);
}
