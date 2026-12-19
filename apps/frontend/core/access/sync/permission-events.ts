import { invalidateWorkspacePermissions } from "./permission-cache";

type Event =
  | { type: "WORKSPACE_ROLE_UPDATED"; workspaceId: string }
  | { type: "BILLING_UPDATED"; workspaceId: string }
  | { type: "FEATURE_UPDATED"; workspaceId: string };

export function emitPermissionEvent(event: Event) {
  switch (event.type) {
    case "WORKSPACE_ROLE_UPDATED":
    case "BILLING_UPDATED":
    case "FEATURE_UPDATED":
      invalidateWorkspacePermissions(event.workspaceId);
      break;
  }
}


