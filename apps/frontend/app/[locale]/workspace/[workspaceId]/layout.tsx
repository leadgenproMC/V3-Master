import {
  notFound,
  redirect,
} from "next/navigation";

import WorkspaceLayout from "@/features/layout/components/WorkspaceLayout";

import {
  WorkspaceProvider,
} from "@/core/context/workspace-context";

import {
  getWorkspaceService,
} from "@/core/services/workspace.service";

import {
  getUser,
} from "@/core/auth/server/get-user";

import {
  WorkspaceOnboardingService,
} from "@/core/workspace/services/workspace-onboarding-status.service";

import {
  getUserWorkspaces,
} from "@/core/tenant/services/tenant.service";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; workspaceId: string }>;
}) {
  const {
    locale,
    workspaceId,
  } = await params;

  const user = await getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  let workspace;
  let onboarding;
  let workspaceSelector;

  try {
    [workspace, onboarding, workspaceSelector] = await Promise.all([
      getWorkspaceService(workspaceId, user.id),
      WorkspaceOnboardingService.get(workspaceId, user.id),
      getUserWorkspaces(user.id),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      message === "WORKSPACE_ACCESS_DENIED" ||
      message === "WORKSPACE_NOT_FOUND" ||
      message === "WORKSPACE_CREDITS_NOT_FOUND"
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <WorkspaceProvider
      workspace={workspace}
    >
      <WorkspaceLayout
        user={user}
        locale={locale}
        workspaceId={workspaceId}
        showWelcomeModal={!onboarding.completed}
        workspaces={workspaceSelector.workspaces}
        organizations={workspaceSelector.organizations}
        personalAccount={workspaceSelector.personalAccount}
      >
        {children}
      </WorkspaceLayout>
    </WorkspaceProvider>
  );
}
