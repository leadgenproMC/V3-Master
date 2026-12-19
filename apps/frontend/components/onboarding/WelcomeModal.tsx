"use client";

import { useEffect } from "react";

interface WelcomeModalProps {
  onComplete: () => void;
  onClose: () => void;
  error?: string;
}

export default function WelcomeModal({
  onComplete,
  onClose,
  error,
}: WelcomeModalProps) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm px-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar bienvenida"
        className="absolute top-6 right-6 z-10 rounded-lg p-2 text-zinc-400 hover:text-white transition-colors"
      >
        <span className="sr-only">Cerrar bienvenida</span>
        <svg
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.5"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18 18 6M6 6l12 12"
          />
        </svg>
      </button>

      <div
        className="
          w-full
          max-w-lg
          rounded-2xl
          border
          border-zinc-800
          bg-zinc-950
          p-8
          shadow-2xl
          relative
          z-20
          animate-in
          fade-in
          zoom-in
          duration-300
        "
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6000fc]">
          LeadGenPro
        </p>

        <h2
          id="welcome-modal-title"
          className="mt-4 text-3xl font-semibold text-white"
        >
          Bienvenido a LeadGenPro
        </h2>

        <p className="mt-4 text-base leading-7 text-zinc-400">
          Tu espacio de trabajo ya está preparado. Desde aquí podrás
          gestionar tus leads, generar nuevas oportunidades y trabajar
          con las herramientas de LeadGenPro.
        </p>

        {
          error && (
            <p
              className="
                mt-4
                text-sm
                leading-6
                text-red-400
              "
            >
              {error}
            </p>
          )
        }

        <button
          type="button"
          onClick={onComplete}
          className="
            mt-8
            w-full
            rounded-xl
            bg-white
            px-5
            py-3
            text-sm
            font-semibold
            text-zinc-950
            transition
            hover:bg-zinc-200
          "
        >
          Empezar
        </button>
      </div>
    </div>
  );
}
