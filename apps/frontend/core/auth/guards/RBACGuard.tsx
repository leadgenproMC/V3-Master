"use client";

import { ReactNode } from "react";
import { useWorkspacePermissions } from "@/core/rbac/hooks/useWorkspacePermissions";

export function RBACGuard({
  feature,
  children,
  fallback = null,
}: {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { can, loading } = useWorkspacePermissions();

  if (loading) return null;

  if (!can(feature)) return <>{fallback}</>;

  return <>{children}</>;
}


