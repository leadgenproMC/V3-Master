import CheckoutPageClient from "./CheckoutPageClient";
import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";
import { getServerContext } from "@/core/context/server-context";

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function CheckoutPage({ params }: PageProps) {
  const { locale } = await params;
  const context = await getServerContext();
  const workspaceId = context.workspaceId;
  const user = context.userId ? { id: context.userId } : undefined;

  return (
    <>
      <WorkspaceHeader
        locale={locale}
        user={user}
        workspaceId={workspaceId}
      />
      <WorkspaceSidebar
        locale={locale}
        workspaceId={workspaceId}
      />
      <main className="min-h-screen bg-zinc-950 text-zinc-100 pt-20 lg:ml-20">
        <CheckoutPageClient workspaceId={workspaceId} />
      </main>
    </>
  );
}
