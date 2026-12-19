import { getServerContext } from "@/core/context/server-context";
import MarketsPage from "@/features/markets/components/MarketsPage";
import MarketsPremiumNotice from "@/features/markets/components/MarketsPremiumNotice";
import { hasMarketResearchAccessApplication } from "@/features/markets/application/market-research-access.application";

interface MarketsRouteProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function MarketsRoute({ params }: MarketsRouteProps) {
  const { locale, workspaceId } = await params;
  const context = await getServerContext(workspaceId);
  const hasMarketAccess = await hasMarketResearchAccessApplication(context.workspaceId);

  if (!hasMarketAccess) {
    return <MarketsPremiumNotice locale={locale} />;
  }

  return (
    <MarketsPage
      locale={locale}
      workspaceId={context.workspaceId}
      userId={context.userId}
    />
  );
}
