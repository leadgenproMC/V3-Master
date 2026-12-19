"use client";

import { useEffect, useRef, useState } from "react";

import {
  generateLeads,
} from "@/features/lead-generator/services/generate-leads.service";

import type { GeneratedLeadDTO } from "@/features/lead-generator/dto/generated-lead.dto";

interface LeadGeneratorPanelProps {
  workspaceId: string;
  locale: string;
  personalBalance: number;
  workspaceBalance: number;
  organizationBalance: number;
  onSuccess: () => Promise<void>;
  onCreditsRefresh: () => Promise<void>;
  onLeadsGenerated?: (leads: GeneratedLeadDTO[]) => void;
  onGenerationError?: (error: string) => void;
  dictionary: Record<string, any>;
}

const NICHE_SUGGESTIONS = [
  "Dentistas",
  "Psicólogos",
  "Arquitectos",
  "Ingenieros",
  "Restaurantes",
  "Terapeutas",
  "Inversores",
  "Agencias de marketing",
  "Agencias inmobiliarias",
  "Abogados",
  "Clínicas",
  "Gimnasios",
  "Hoteles",
  "Salones de belleza",
  "Consultores",
  "Asesores financieros",
  "Constructoras",
  "Empresas tecnológicas",
];

const LOCATION_SUGGESTIONS = [
  "Madrid",
  "Barcelona",
  "Valencia",
  "Sevilla",
  "Málaga",
  "Bilbao",
  "Lisboa",
  "París",
  "Londres",
  "Nueva York",
  "Miami",
  "Ciudad de México",
  "Buenos Aires",
  "Bogotá",
  "Santiago de Chile",
  "Global",
];

type ActionState = "idle" | "pending" | "uncertain" | "retryable" | "succeeded" | "failed";

export default function LeadGeneratorPanel({
  workspaceId,
  locale,
  personalBalance,
  workspaceBalance,
  organizationBalance,
  onSuccess,
  onCreditsRefresh,
  onLeadsGenerated,
  onGenerationError,
  dictionary,
}: LeadGeneratorPanelProps) {

  const [niche, setNiche] = useState("");
  const [location, setLocation] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [loading, setLoading] = useState(false);
  const [hasGeneratedLeads, setHasGeneratedLeads] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [actionState, setActionState] = useState<ActionState>("idle");
  const [actionIdempotencyKey, setActionIdempotencyKey] = useState<string | null>(null);
  const [actionNiche, setActionNiche] = useState<string | null>(null);
  const [actionLocation, setActionLocation] = useState<string | null>(null);
  const [actionQuantity, setActionQuantity] = useState<number | null>(null);

  // Persistencia de UUID y parámetros ante desmontaje/remontaje del componente.
  // React pierde el estado de useState al desmontarse; este ref preserva la
  // identidad de operación durante la sesión del usuario.
  const persistentActionId = useRef<string | null>(null);
  const persistentActionNiche = useRef<string | null>(null);
  const persistentActionLocation = useRef<string | null>(null);
  const persistentActionQuantity = useRef<number | null>(null);

  const SESSION_KEY_PREFIX = "leadgenpro:lead-generator:";

function sessionGet(key: string): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY_PREFIX + key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY_PREFIX + key, value);
  } catch {
    // sessionStorage no disponible o cuota excedida: continuar sin persistencia
  }
}

function sessionRemove(key: string): void {
  try {
    sessionStorage.removeItem(SESSION_KEY_PREFIX + key);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

// Inicializar estado persistente desde sessionStorage al montar el componente.
// Esto protege el UUID y los parámetros ante desmontaje/remontaje durante la sesión.
useEffect(() => {
  const savedId = sessionGet("idempotencyKey");
  const savedNiche = sessionGet("niche");
  const savedLocation = sessionGet("location");
  const savedQty = sessionGet("quantity");
  const savedState = sessionGet("actionState");

  if (savedId) {
    setActionIdempotencyKey(savedId);
    persistentActionId.current = savedId;
  }
  if (savedNiche) {
    setActionNiche(savedNiche);
    persistentActionNiche.current = savedNiche;
    setNiche(savedNiche);
  }
  if (savedLocation) {
    setActionLocation(savedLocation);
    persistentActionLocation.current = savedLocation;
    setLocation(savedLocation);
  }
  if (savedQty) {
    setActionQuantity(Number(savedQty));
    persistentActionQuantity.current = Number(savedQty);
    setQuantity(Number(savedQty));
  }
  if (savedState && (savedState === "uncertain" || savedState === "retryable" || savedState === "succeeded" || savedState === "failed")) {
    setActionState(savedState as ActionState);
  }
}, []);

// Sincronizar estado persistente a sessionStorage en cada cambio relevante.
useEffect(() => {
  if (actionIdempotencyKey) {
    sessionSet("idempotencyKey", actionIdempotencyKey);
    persistentActionId.current = actionIdempotencyKey;
  }
  if (actionNiche) {
    sessionSet("niche", actionNiche);
    persistentActionNiche.current = actionNiche;
  }
  if (actionLocation) {
    sessionSet("location", actionLocation);
    persistentActionLocation.current = actionLocation;
  }
  if (actionQuantity !== null) {
    sessionSet("quantity", String(actionQuantity));
    persistentActionQuantity.current = actionQuantity;
  }
  sessionSet("actionState", actionState);
}, [actionState, actionIdempotencyKey, actionNiche, actionLocation, actionQuantity]);

  const totalAvailable =
    personalBalance + workspaceBalance + organizationBalance;

  const [nicheOpen, setNicheOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  const nicheRef = useRef<HTMLDivElement>(null);
  const locationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (
        nicheRef.current &&
        !nicheRef.current.contains(target)
      ) {
        setNicheOpen(false);
      }

      if (
        locationRef.current &&
        !locationRef.current.contains(target)
      ) {
        setLocationOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  const filteredNiches = NICHE_SUGGESTIONS.filter(
    (suggestion) =>
      suggestion
        .toLowerCase()
        .includes(niche.toLowerCase())
  );

  const filteredLocations = LOCATION_SUGGESTIONS.filter(
    (suggestion) =>
      suggestion
        .toLowerCase()
        .includes(location.toLowerCase())
  );

  async function handleGenerate() {
    try {
      setLoading(true);
      setGenerationError(null);

      // Ciclo de vida del Idempotency-Key con estado explícito (etapa 5T):
      // - idle/succeeded/failed: nueva acción deliberada → UUID nuevo
      // - pending/uncertain/retryable: reintento de la misma acción → conservar UUID y parámetros
      const esReintento =
        actionState === "pending" ||
        actionState === "uncertain" ||
        actionState === "retryable";

      let currentKey: string;
      let currentNiche: string;
      let currentLocation: string;
      let currentQuantity: number;

      if (esReintento && actionIdempotencyKey) {
        // Reutilizar UUID y parámetros originales (resultado incierto o pendiente)
        currentKey = actionIdempotencyKey;
        currentNiche = actionNiche ?? niche;
        currentLocation = actionLocation ?? location;
        currentQuantity = actionQuantity ?? quantity;
      } else {
        // Nueva acción deliberada: generar UUID nuevo y usar parámetros actuales
        currentKey = crypto.randomUUID();
        currentNiche = niche;
        currentLocation = location;
        currentQuantity = quantity;

        setActionIdempotencyKey(currentKey);
        setActionNiche(currentNiche);
        setActionLocation(currentLocation);
        setActionQuantity(currentQuantity);
      }

      setActionState("pending");

      const result =
        await generateLeads({
          niche: currentNiche,
          location: currentLocation,
          quantity: currentQuantity,
          idempotencyKey: currentKey,
        });

      setHasGeneratedLeads(true);

      if (
        result &&
        Array.isArray(result.leads) &&
        result.leads.length > 0
      ) {
        onLeadsGenerated?.(result.leads);
      }

      await onSuccess();
      setActionState("succeeded");
      setActionIdempotencyKey(null);
      sessionRemove("idempotencyKey");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Error desconocido generando leads";

      // Clasificación de errores de etapa 5T:
      // - UNCERTAIN: errores de red, timeout, AbortError, HTTP 5xx, cualquier respuesta
      //   cuyo resultado de débito no pueda determinarse → conservar UUID y parámetros
      // - RETRYABLE: HTTP 429 y respuestas explícitamente temporales → conservar UUID y parámetros
      // - FAILED: 4xx demostrado como anterior al débito (incluye OPERATION_ALREADY_SETTLED)
      //   → liberar UUID, permitir nueva acción
      // - SUCCEEDED: solo respuesta de éxito confirmada (manejado en el bloque try)
      const esErrorDeRed =
        error instanceof TypeError ||
        message === "Failed to fetch" ||
        message.includes("network") ||
        message.includes("timeout") ||
        message.includes("AbortError");

      const errorTyped = error as Error & {
        isNetworkError?: boolean;
        isRetryable?: boolean;
        isUncertain?: boolean;
        status?: number;
        code?: string;
      };

      let esIncertido = false;
      let esTemporal = false;

      const esOperacionYaCerrada =
        errorTyped.code === "OPERATION_ALREADY_SETTLED" ||
        errorTyped.code === "OPERATION_ALREADY_REFUNDED" ||
        message === "OPERATION_ALREADY_SETTLED" ||
        message === "OPERATION_ALREADY_REFUNDED";

      if (errorTyped.isRetryable === true) {
        // RETRYABLE: HTTP 429 o respuesta explícitamente temporal
        esTemporal = true;
      } else if (errorTyped.isUncertain === true) {
        // UNCERTAIN: 5xx, red, timeout, AbortError, o cualquier respuesta ambigua
        esIncertido = true;
      } else if (esOperacionYaCerrada) {
        // OPERATION_ALREADY_SETTLED: operación cerrada de forma terminal.
        // Estado "failed" permite liberar UUID y generar una nueva acción
        // con UUID distinto. No es incierto ni retryable.
      } else if (esErrorDeRed) {
        // Error de red no clasificado por el servicio → tratar como incierto
        esIncertido = true;
      } else if (errorTyped.status !== undefined) {
        if (errorTyped.status >= 500 && errorTyped.status < 600) {
          // HTTP 5xx → UNCERTAIN (resultado del débito indeterminado)
          esIncertido = true;
        } else if (errorTyped.status === 429) {
          // HTTP 429 → RETRYABLE
          esTemporal = true;
        } else if (errorTyped.status >= 400 && errorTyped.status < 500) {
          // 4xx: sin evidencia concreta de que ocurrió ANTES del débito,
          // tratar como UNCERTAIN (conservar UUID por seguridad)
          esIncertido = true;
        } else {
          // Cualquier otro código de estado no-OK → UNCERTAIN por defecto
          esIncertido = true;
        }
      } else {
        // Error sin clasificación clara → UNCERTAIN por seguridad
        esIncertido = true;
      }

      if (esTemporal) {
        setActionState("retryable");
      } else if (esIncertido) {
        setActionState("uncertain");
      } else {
        setActionState("failed");
        setActionIdempotencyKey(null);
        sessionRemove("idempotencyKey");
      }

      setGenerationError(message);
      onGenerationError?.(message);

      console.error("Error generando leads:", error);
    } finally {
      setLoading(false);
    }
  }

  // Permite iniciar una nueva acción deliberada desde fuera (ej. botón de "Nueva generación").
  // Bloqueado cuando existe una operación incierta o retryable sin resolver:
  // nunca se libera la UUID de una operación cuya resultado no se conoce.
  function reiniciarAccion() {
    if (actionState === "uncertain" || actionState === "retryable") {
      // No se puede reiniciar una operación cuyo resultado es desconocido.
      // El usuario debe resolverla primero (reintento o éxito confirmado).
      return;
    }
    setActionState("idle");
    setActionIdempotencyKey(null);
    setActionNiche(null);
    setActionLocation(null);
    setActionQuantity(null);
    setGenerationError(null);
    setHasGeneratedLeads(false);
    persistentActionId.current = null;
    persistentActionNiche.current = null;
    persistentActionLocation.current = null;
    persistentActionQuantity.current = null;
    sessionRemove("idempotencyKey");
    sessionRemove("niche");
    sessionRemove("location");
    sessionRemove("quantity");
    sessionRemove("actionState");
  }

  return (
    <div className="space-y-6">

      {/* CAMPOS DEL GENERADOR */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

        {/* =====================================================
            NICHO
            ===================================================== */}
        <div
          ref={nicheRef}
          className="relative space-y-2"
        >
          <label
            htmlFor="lead-niche"
            className="text-sm font-medium text-zinc-300"
          >
            {dictionary.niche}
          </label>

          <input
            id="lead-niche"
            value={niche}
            onChange={(e) => {
              setNiche(e.target.value);
              setNicheOpen(true);
            }}
            onFocus={() => setNicheOpen(true)}
            placeholder={dictionary.nichePlaceholder}
            autoComplete="off"
            className="
              w-full
              rounded-lg
              border
              border-white/10
              bg-white/[0.04]
              h-10
              px-4
              text-white
              placeholder:text-white/40
              outline-none
              transition-colors
              focus:border-white/25
            "
          />

          {nicheOpen && filteredNiches.length > 0 && (
            <div
              className="
                absolute
                left-0
                right-0
                top-full
                z-50
                mt-2
                max-h-64
                overflow-y-auto
                rounded-xl
                border
                border-white/10
                bg-zinc-950
                p-1
                shadow-2xl
              "
            >
              {filteredNiches.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    setNiche(suggestion);
                    setNicheOpen(false);
                  }}
                  className="
                    block
                    w-full
                    rounded-lg
                    px-4
                    py-2.5
                    text-left
                    text-sm
                    text-zinc-300
                    transition-all
                    duration-150
                    hover:bg-[#6000FC]
                    hover:text-white
                  "
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>


        {/* =====================================================
            UBICACIÓN
            ===================================================== */}
        <div
          ref={locationRef}
          className="relative space-y-2"
        >
          <label
            htmlFor="lead-location"
            className="text-sm font-medium text-zinc-300"
          >
            {dictionary.location}
          </label>

          <input
            id="lead-location"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setLocationOpen(true);
            }}
            onFocus={() => setLocationOpen(true)}
            placeholder={dictionary.locationPlaceholder}
            autoComplete="off"
            className="
              w-full
              rounded-lg
              border
              border-white/10
              bg-white/[0.04]
              h-10
              px-4
              text-white
              placeholder:text-white/40
              outline-none
              transition-colors
              focus:border-white/25
            "
          />

          {locationOpen && filteredLocations.length > 0 && (
            <div
              className="
                absolute
                left-0
                right-0
                top-full
                z-50
                mt-2
                max-h-64
                overflow-y-auto
                rounded-xl
                border
                border-white/10
                bg-zinc-950
                p-1
                shadow-2xl
              "
            >
              {filteredLocations.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    setLocation(suggestion);
                    setLocationOpen(false);
                  }}
                  className="
                    block
                    w-full
                    rounded-lg
                    px-4
                    py-2.5
                    text-left
                    text-sm
                    text-zinc-300
                    transition-all
                    duration-150
                    hover:bg-[#6000FC]
                    hover:text-white
                  "
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>


        {/* =====================================================
            CANTIDAD
            ===================================================== */}
        <div className="space-y-2">
          <label
            htmlFor="lead-quantity"
            className="text-sm font-medium text-zinc-300"
          >
            {dictionary.quantity}
          </label>

          <input
            id="lead-quantity"
            type="number"
            min={1}
            max={Math.min(totalAvailable, 100)}
            value={quantity}
            onChange={(e) =>
              setQuantity(Number(e.target.value))
            }
            className="
              w-full
              rounded-lg
              border
              border-white/10
              bg-white/[0.04]
              h-10
              px-3
              text-white
              outline-none
              transition-colors
              focus:border-white/25
            "
          />
        </div>

      </div>


      {/* =====================================================
          ACCIONES
          ===================================================== */}
        {generationError && (
          <div
            className="
              w-full
              rounded-xl
              border
              border-red-500/30
              bg-red-500/10
              px-4
              py-3
              text-sm
              text-red-300
            "
          >
            {generationError}
          </div>
        )}
      <div className="flex justify-center">


        <button
          type="button"
          onClick={handleGenerate}
          disabled={
            loading ||
            totalAvailable < 1 ||
            !niche.trim() ||
            !location.trim() ||
            quantity < 1
          }
          className="
            rounded-xl
            border
            border-[#6000FC]/50
            bg-[#6000FC]/[0.16]
            px-7
            py-3
            font-medium
            text-white
            transition-all
            duration-300
            ease-out
            hover:border-[#0CB740]/60
            hover:bg-[#0CB740]/[0.16]
            hover:text-white
            disabled:cursor-not-allowed
            disabled:opacity-50
            disabled:hover:translate-y-0
          "
        >
          {loading
            ? dictionary.buttonGenerating
            : dictionary.buttonGenerate}
        </button>

      </div>

    </div>
  );
}

