// ============================================================
// LeadGenPro V3 - Shared: Workspace Store
// Zustand store for workspace state management
// ============================================================

import { create } from "zustand";

export interface WorkspaceStoreState {
  workspaceId: string | null;
  workspaceName: string | null;
  setWorkspace: (workspaceId: string, workspaceName: string) => void;
  clearWorkspace: () => void;
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set) => ({
  workspaceId: null,
  workspaceName: null,
  setWorkspace: (workspaceId, workspaceName) =>
    set({ workspaceId, workspaceName }),
  clearWorkspace: () => set({ workspaceId: null, workspaceName: null }),
}));
