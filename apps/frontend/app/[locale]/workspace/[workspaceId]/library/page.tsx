"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, ShieldCheck } from "lucide-react";

import KnowledgeLibraryList from "@/features/markets/components/KnowledgeLibraryList";
import KnowledgeLibraryForm from "@/features/markets/components/KnowledgeLibraryForm";
import KnowledgeItemCard from "@/features/markets/components/KnowledgeItemCard";
import type { KnowledgeItem } from "@/features/markets/contracts/knowledge.schema";

interface LibraryPageClientProps {
  workspaceId: string;
  userId: string;
}

export default function LibraryPageClient({
  workspaceId,
  userId,
}: LibraryPageClientProps) {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [editingItem, setEditingItem] = useState<KnowledgeItem | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadItems();
  }, [workspaceId]);

  async function loadItems() {
    setIsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);

      const response = await fetch(
        `/api/markets/library?${params.toString()}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudieron cargar los elementos de la biblioteca.");
      }

      const data = await response.json();
      setItems(data.items ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete(item: KnowledgeItem) {
    if (
      !window.confirm(
        `¿Eliminar el elemento "${item.title}"?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/markets/library/${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo eliminar el elemento.");
      }

      setItems((current) =>
        current.filter((i) => i.id !== item.id)
      );
      setHighlightedId(
        highlightedId === item.id ? null : highlightedId
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado."
      );
    }
  }

  function handleSave(savedItem: KnowledgeItem) {
    setItems((current) => {
      const exists = current.some((i) => i.id === savedItem.id);
      if (exists) {
        return current.map((i) =>
          i.id === savedItem.id ? savedItem : i
        );
      }
      return [savedItem, ...current];
    });
    setOpenForm(false);
    setEditingItem(null);
  }

  const highlightedItem = items.find((i) => i.id === highlightedId);

  return (
    <div className="min-h-full text-white">
      <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href={`/es/workspace/${workspaceId}/markets`}
              className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
            >
              <ArrowLeft size={15} />
              Volver a Mercados
            </Link>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Biblioteca de conocimiento
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              Guarda investigaciones, fichas de competidores, informes y notas
              para reutilizarlas en el futuro. Tres niveles de privacidad:
              usuario, organización y maestro.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingItem(null);
              setOpenForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6000fc] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7020ff]"
          >
            <Plus size={16} />
            Nuevo elemento
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-white">
                Biblioteca
              </h2>
              <p className="text-sm text-zinc-400">
                Conocimiento reutilizable por nivel de privacidad.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Buscar en biblioteca…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      loadItems();
                    }
                  }}
                  className="
                    rounded-lg
                    border
                    border-white/10
                    bg-black/25
                    pl-9
                    pr-3
                    py-2
                    text-sm
                    text-white
                    outline-none
                    transition
                    focus:border-[#6000fc]/70
                  "
                />
                <ShieldCheck
                  size={16}
                  className="absolute left-3 top-2.5 text-zinc-500"
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-zinc-400 italic">
              Cargando biblioteca…
            </p>
          ) : (
            <>
              {highlightedItem && (
                <div className="mb-6 p-6 rounded-xl border border-[#6000fc]/30 bg-[#6000fc]/[0.05]">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#6000fc]">
                        Elemento seleccionado
                      </h3>
                      <h2 className="mt-1 text-lg font-semibold text-white">
                        {highlightedItem.title}
                      </h2>
                    </div>
                    <button
                      onClick={() => setHighlightedId(null)}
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
                        text-zinc-500
                        transition
                        hover:bg-white/5
                        hover:text-white
                      "
                    >
                      <span className="text-[10px]">×</span>
                      Deseleccionar
                    </button>
                  </div>
                  <KnowledgeItemCard
                    item={highlightedItem}
                    highlight
                  />
                </div>
              )}

              <KnowledgeLibraryList
                items={items}
                onItemSelect={(item) => {
                  setEditingItem(item);
                  setHighlightedId(item.id);
                  setOpenForm(true);
                }}
                onDelete={handleDelete}
              />
            </>
          )}
        </div>

        {openForm && (
          <KnowledgeLibraryForm
            item={editingItem ?? undefined}
            workspaceId={workspaceId}
            userId={userId}
            onSave={handleSave}
            onClose={() => {
              setOpenForm(false);
              setEditingItem(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
