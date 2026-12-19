import { getServerContext } from "@/core/context/server-context";
import StadisticsPage from "@/features/stadistics/components/StadisticsPage";

interface StatisticsPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function StatisticsPage({ params }: StatisticsPageProps) {
  const { locale, workspaceId } = await params;
  await getServerContext(workspaceId);

  return <StadisticsPage locale={locale} workspaceId={workspaceId} />;
}


