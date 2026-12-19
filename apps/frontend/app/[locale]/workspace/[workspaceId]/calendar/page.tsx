import { getServerContext } from "@/core/context/server-context";
import { CalendarView } from "@/features/calendar/components/CalendarView";

interface CalendarPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function CalendarPage({ params }: CalendarPageProps) {
  const { locale, workspaceId } = await params;
  const context = await getServerContext(workspaceId);

  return <CalendarView workspaceId={context.workspaceId} locale={locale} />;
}
