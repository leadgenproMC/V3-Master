"use client";

import { useCallback, useEffect, useState } from "react";
import { Share2, Trash2, X } from "lucide-react";
import { z } from "zod";

const sharingResponseSchema = z.object({
  ok: z.literal(true),
  calendarId: z.string().uuid(),
  members: z.array(z.object({
    userId: z.string().uuid(),
    name: z.string(),
  })),
  permissions: z.array(z.object({
    grantee_user_id: z.string().uuid(),
    permission_level: z.enum(["read", "edit"]),
  })),
});

type SharingResponse = z.infer<typeof sharingResponseSchema>;

interface CalendarSharingControlProps {
  workspaceId: string;
}

export function CalendarSharingControl({
  workspaceId,
}: CalendarSharingControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [sharing, setSharing] = useState<SharingResponse | null>(null);
  const [selectedMember, setSelectedMember] = useState("");
  const [permissionLevel, setPermissionLevel] = useState<"read" | "edit">("read");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadSharing = useCallback(async () => {
    const response = await fetch(
      `/api/calendar/sharing?workspaceId=${encodeURIComponent(workspaceId)}`,
      { cache: "no-store" },
    );
    const payload: unknown = await response.json();
    const parsed = sharingResponseSchema.safeParse(payload);

    if (!response.ok || !parsed.success) {
      throw new Error("No se pudo cargar el acceso al calendario.");
    }

    setSharing(parsed.data);
    setSelectedMember((current) =>
      current || parsed.data.members[0]?.userId || "",
    );
  }, [workspaceId]);

  useEffect(() => {
    if (isOpen && !sharing) {
      loadSharing().catch(() => {
        setMessage("No se pudo cargar el acceso al calendario.");
      });
    }
  }, [isOpen, sharing, loadSharing]);

  async function savePermission() {
    if (!selectedMember) {
      return;
    }

    setIsSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/calendar/sharing?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberUserId: selectedMember,
          permissionLevel,
        }),
        },
      );

      if (!response.ok) {
        throw new Error("No se pudo guardar el permiso.");
      }

      await loadSharing();
      setMessage("Permiso actualizado.");
    } catch {
      setMessage("No se pudo guardar el permiso.");
    } finally {
      setIsSaving(false);
    }
  }

  async function revokePermission(memberUserId: string) {
    setIsSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/calendar/sharing?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberUserId }),
        },
      );

      if (!response.ok) {
        throw new Error("No se pudo retirar el permiso.");
      }

      await loadSharing();
      setMessage("Acceso retirado.");
    } catch {
      setMessage("No se pudo retirar el permiso.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white sm:px-3"
        aria-label="Compartir calendario"
        aria-expanded={isOpen}
        aria-controls="calendar-sharing-panel"
        onClick={() => {
          setIsOpen((open) => !open);
          setMessage("");
        }}
      >
        <Share2 size={16} />
        <span className="hidden sm:inline">Compartir</span>
      </button>

      {isOpen && (
        <section
          id="calendar-sharing-panel"
          aria-label="Permisos del calendario"
          className="absolute right-0 top-12 z-30 w-80 rounded-xl border border-white/10 bg-zinc-950 p-4 shadow-xl"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-medium text-white">Compartir calendario</h3>
            <button
              type="button"
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"
              aria-label="Cerrar permisos"
              onClick={() => setIsOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          {sharing ? (
            <>
              <div className="flex gap-2">
                <select
                  aria-label="Miembro del workspace"
                  value={selectedMember}
                  onChange={(event) => {
                    const memberUserId = event.target.value;
                    setSelectedMember(memberUserId);
                    const existingPermission = sharing.permissions.find(
                      (permission) => permission.grantee_user_id === memberUserId,
                    );
                    setPermissionLevel(existingPermission?.permission_level ?? "read");
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white"
                >
                  {sharing.members.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Nivel de permiso"
                  value={permissionLevel}
                  onChange={(event) => {
                    const nextLevel = event.target.value;
                    if (nextLevel === "read" || nextLevel === "edit") {
                      setPermissionLevel(nextLevel);
                    }
                  }}
                  className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-2 text-sm text-white"
                >
                  <option value="read">Lectura</option>
                  <option value="edit">Edición</option>
                </select>
              </div>

              <button
                type="button"
                disabled={!selectedMember || isSaving}
                onClick={savePermission}
                className="mt-3 w-full rounded-lg bg-[#6000fc] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#710dff] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? "Guardando…" : "Guardar permiso"}
              </button>

              <ul className="mt-4 space-y-2">
                {sharing.permissions.map((permission) => {
                  const member = sharing.members.find(
                    (candidate) => candidate.userId === permission.grantee_user_id,
                  );

                  return (
                    <li
                      key={permission.grantee_user_id}
                      className="flex items-center justify-between gap-3 border-t border-white/10 pt-2 text-sm"
                    >
                      <span className="min-w-0 truncate text-zinc-300">
                        {member?.name ?? permission.grantee_user_id}
                        <span className="ml-2 text-zinc-500">
                          {permission.permission_level === "edit" ? "Edición" : "Lectura"}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={isSaving}
                        className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white disabled:opacity-50"
                        aria-label={`Retirar acceso a ${member?.name ?? permission.grantee_user_id}`}
                        onClick={() => revokePermission(permission.grantee_user_id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>

              {sharing.members.length === 0 && (
                <p className="mt-3 text-sm text-zinc-500">
                  No hay otros miembros en este workspace.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-zinc-400">Cargando miembros…</p>
          )}

          {message && (
            <p className="mt-3 text-sm text-zinc-400" role="status">
              {message}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
