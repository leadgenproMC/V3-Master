// ============================================================
// LeadGenPro V3 - Shared: WorkspaceProvider
// React context provider for workspace context
// ============================================================

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface WorkspaceContextType {
  workspaceId: string | null;
  setWorkspaceId: (workspaceId: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(
  undefined
);

export function WorkspaceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  return (
    <WorkspaceContext.Provider value={{ workspaceId, setWorkspaceId }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}
