"use client";

import { useWorkspace } from "../hooks/useWorkspace";


interface WorkspaceSwitcherProps {
  workspaces: {
    workspace_id: string;
  }[];
}


export function WorkspaceSwitcher({
  workspaces,
}: WorkspaceSwitcherProps) {


  const {
    workspaceId,
  } = useWorkspace();



  function handleChange(
    event: React.ChangeEvent<HTMLSelectElement>
  ) {

    const nextWorkspaceId =
      event.target.value;


    window.location.href =
      `/workspace/${nextWorkspaceId}/dashboard`;

  }



  return (
    <select
      value={workspaceId}
      onChange={handleChange}
      className="
        rounded-lg
        border
        border-zinc-800
        bg-zinc-950
        px-3
        py-2
        text-sm
        text-white
      "
    >

      {workspaces.map((ws) => (

        <option
          key={ws.workspace_id}
          value={ws.workspace_id}
        >
          {ws.workspace_id}
        </option>

      ))}

    </select>
  );
}