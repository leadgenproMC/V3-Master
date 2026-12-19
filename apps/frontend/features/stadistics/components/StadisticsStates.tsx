export type StatisticsDataState =
  | "loading"
  | "ready"
  | "unavailable"
  | "not-calculable"
  | "partial";

export function StatisticsLoading() {
  return (
    <p className="sr-only" role="status" aria-live="polite">
      Cargando estadísticas.
    </p>
  );
}

interface StatisticsEmptyProps {
  scope: "workspace" | "period";
}

export function StatisticsEmpty({ scope }: StatisticsEmptyProps) {
  const isWorkspaceEmpty = scope === "workspace";

  return (
    <section
      className="border-t border-white/10 py-10 text-center"
      role="status"
      aria-live="polite"
    >
      <h2 className="text-base font-medium text-white/80">
        {isWorkspaceEmpty ? "Workspace sin registros" : "Periodo sin actividad"}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/45">
        {isWorkspaceEmpty
          ? "No hay registros disponibles en este workspace."
          : "No se registró actividad temporal en el periodo seleccionado."}
      </p>
    </section>
  );
}

interface StatisticsErrorProps {
  onRetry: () => void;
}

export function StatisticsError({ onRetry }: StatisticsErrorProps) {
  return (
    <section
      className="border-t border-white/10 py-8"
      role="alert"
      aria-live="assertive"
    >
      <h2 className="text-base font-medium text-white/80">
        No se pudieron cargar las estadísticas.
      </h2>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 min-h-10 rounded-lg border border-white/10 px-3 text-sm text-white/75 transition hover:bg-white/[0.05]"
      >
        Reintentar
      </button>
    </section>
  );
}

export function StatisticsUnavailable() {
  return (
    <p className="text-sm text-white/50" role="status">
      No disponible
    </p>
  );
}

export function StatisticsNotCalculable() {
  return (
    <p className="text-sm text-white/50" role="status">
      No calculable
    </p>
  );
}

export function StatisticsPartial() {
  return (
    <p
      className="border-l-2 border-amber-300/50 pl-3 text-sm text-white/60"
      role="status"
    >
      <span className="font-medium text-white/75">Datos parciales.</span>{" "}
      Esta previsualización no incluye valores; en uso real solo se mostrarán los recibidos.
    </p>
  );
}