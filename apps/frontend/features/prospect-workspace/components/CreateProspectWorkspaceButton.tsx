"use client";

import {
  useParams,
  useRouter,
} from "next/navigation";

import {
  useState,
} from "react";

import {
  ArrowRight,
} from "lucide-react";

interface CreateProspectWorkspaceButtonProps {
  leadId: string;
}

export default function CreateProspectWorkspaceButton({
  leadId,
}: CreateProspectWorkspaceButtonProps) {

  const router = useRouter();

  const params = useParams<{
    locale: string;
    workspaceId: string;
  }>();

  const [
    loading,
    setLoading,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  async function handleCreate() {

    setError(null);

    try {

      setLoading(true);

      const response = await fetch(
        "/api/prospect-workspaces",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            leadId,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(
          data?.error ??
          "Unable to create prospect workspace"
        );
      }

      const locale =
        params.locale ?? "es";
      const workspaceId =
        params.workspaceId;
      if (!workspaceId) {
        throw new Error(
          "Workspace ID is missing from the current route"
        );
      }
      const prospectWorkspaceId =
        data.prospectWorkspace?.id;
      if (
        !prospectWorkspaceId ||
        prospectWorkspaceId !== leadId ||
        data.prospectWorkspace?.workspaceId !== workspaceId
      ) {
        throw new Error(
          "Prospect workspace identity is invalid"
        );
      }

      router.push(
        `/${locale}/workspace/${workspaceId}/prospect-workspaces/${prospectWorkspaceId}`
      );

    }
    catch (error) {

      console.error(
        "CREATE PROSPECT WORKSPACE BUTTON ERROR",
        error
      );

      const errorMessage = error instanceof Error ? error.message : "No se pudo crear el workspace del prospecto.";

      setError(
        errorMessage === "LEAD_NOT_FOUND"
          ? "Este prospecto no pertenece a tu workspace o no existe."
          : errorMessage
      );
    }
    finally {

      setLoading(false);

    }

  }

  return (

    <div className="flex flex-col gap-2">

      <button
        onClick={handleCreate}
        disabled={loading}
        className="
          flex
          items-center
          gap-2
          rounded-lg
          border
          border-white/10
          px-3
          py-2
          text-xs
          text-white/70
          hover:bg-white/5
          disabled:opacity-50
        "
      >

        <ArrowRight
          size={14}
          strokeWidth={1.5}
        />

        {
          loading
            ? "Creando..."
            : "Crear Workspace"
        }

      </button>

      {error && (
        <p className="text-xs leading-5 text-red-400/90">
          {error}
        </p>
      )}

    </div>

  );

}
