"use client";

import { useState, useEffect } from "react";
import { MessageCircle, Clock, User } from "lucide-react";

import type { CollaborationComment } from "@/features/markets/contracts/alerts-panels-collaboration.schema";

interface CollaborationCommentsProps {
  entityType: string;
  entityId: string;
  workspaceId: string;
  userId: string;
  currentUserName?: string;
  currentUserAvatar?: string;
}

export default function CollaborationComments({
  entityType,
  entityId,
  workspaceId,
  userId,
  currentUserName,
  currentUserAvatar,
}: CollaborationCommentsProps) {
  const [comments, setComments] = useState<CollaborationComment[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadComments();
  }, []);

  async function loadComments() {
    try {
      const response = await fetch(
        `/api/markets/comments/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) return;

      const data = await response.json();
      setComments(data.comments ?? []);
    } catch {
      // Silently fail for comments
    }
  }

  async function handleAddComment() {
    if (!input.trim()) return;

    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/markets/comments/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            content: input.trim(),
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Error creando comentario");
      }

      const result = await response.json();
      setComments((current) => [...current, result.comment]);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="
      rounded-xl
      border
      border-white/10
      bg-white/[0.025]
      p-4
      flex
      flex-col
      gap-4
    ">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle size={16} className="text-[#6000fc]" />
          <h3 className="text-sm font-semibold text-white">
            Comentarios y anotaciones
          </h3>
        </div>
        <span className="text-xs text-zinc-500">
          {comments.length}
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
          <p className="text-sm text-rose-200">{error}</p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-3 max-h-[300px]">
        {comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <p className="text-xs text-zinc-500">
              Sin comentarios aún. Sé el primero en aportar una nota o fuente.
            </p>
          </div>
        ) : (
          comments.map((comment) => (
            <div
              key={comment.id}
              className="
                flex
                gap-3
                pt-3
                border-t
                border-white/5
                first:border-t-0
                first:pt-0
              "
            >
              <div className="
                flex
                h-7
                w-7
                shrink-0
                items-center
                justify-center
                rounded-full
                bg-white/[0.05]
                text-zinc-400
              ">
                <User size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-white">
                    {currentUserName ?? "Usuario"}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {new Date(comment.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-zinc-300 leading-5 whitespace-pre-wrap">
                  {comment.content}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-white/10 pt-3">
        <form onSubmit={(e) => { e.preventDefault(); handleAddComment(); }} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Añadir un comentario o fuente…"
            disabled={isLoading}
            className="
              flex-1
              rounded-lg
              border
              border-white/10
              bg-black/25
              px-3
              py-2
              text-sm
              text-white
              outline-none
              transition
              placeholder:text-white/25
              focus:border-[#6000fc]/70
              disabled:opacity-50
            "
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="
              rounded-lg
              bg-[#6000fc]
              px-3
              py-2
              text-xs
              font-medium
              text-white
              transition
              hover:bg-[#7020ff]
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            Añadir
          </button>
        </form>
      </div>
    </div>
  );
}
