"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";


export interface Workspace {

  id: string;

  name: string;

  slug: string | null;

  ownerId: string;

  plan: string;

  subscriptionStatus: string;

  createdAt: string | null;

  updatedAt: string | null;

}


interface WorkspaceContextValue {

  workspaceId: string;

  workspace: Workspace;

}


const WorkspaceContext =
  createContext<WorkspaceContextValue | null>(null);


interface WorkspaceProviderProps {

  workspace: Workspace;

  children: ReactNode;

}


export function WorkspaceProvider({
  workspace,
  children,
}: WorkspaceProviderProps) {

  return (

    <WorkspaceContext.Provider
      value={{
        workspaceId: workspace.id,
        workspace,
      }}
    >

      {children}

    </WorkspaceContext.Provider>

  );

}


export function useWorkspace() {

  const context =
    useContext(WorkspaceContext);


  if (!context) {

    throw new Error(
      "useWorkspace debe utilizarse dentro de WorkspaceProvider"
    );

  }


  return context;

}
