"use client";

import { usePermission } from "../rbac/usePermission";

export function FeatureGuard({
  resource,
  action,
  children,
}: {
  resource: any;
  action: any;
  children: React.ReactNode;
}) {
  const { canAccess } = usePermission();

  if (!canAccess(resource, action)) {
    return <div>Not authorized</div>;
  }

  return <>{children}</>;
}


