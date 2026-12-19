import PricingPage from "@/features/pricing/components/PricingPage";
import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";
import { getUser } from "@/core/auth/server/get-user";

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function PlansPage({ params }: PageProps) {
  const { locale } = await params;
  const user = await getUser();
  const workspaceId = user?.user_metadata?.workspace_id ?? "";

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
      <main className="min-h-screen bg-zinc-950 pt-20 text-zinc-100 lg:ml-20">
        <PricingPage variant="free-plan-landing" />
      </main>
    </>
  );
}
