import type { ReportingPeriod } from "../types/stadistics-overview.types";

export type PeriodPreset = "24h" | "7d" | "30d" | "custom";

const periodOptions: ReadonlyArray<{ value: PeriodPreset; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
  { value: "custom", label: "Personalizado" },
];

interface StadisticsPeriodSelectorProps {
  selectedPeriod: PeriodPreset;
  onPeriodChange: (period: PeriodPreset) => void;
  draftPeriod: ReportingPeriod;
  onDraftPeriodChange: (period: ReportingPeriod) => void;
  appliedPeriod: ReportingPeriod | null;
  onApplyCustomPeriod: (period: ReportingPeriod) => void;
}

export default function StadisticsPeriodSelector({
  selectedPeriod,
  onPeriodChange,
  draftPeriod,
  onDraftPeriodChange,
  appliedPeriod,
  onApplyCustomPeriod,
}: StadisticsPeriodSelectorProps) {
  const isValidRange =
    draftPeriod.from.length > 0 &&
    draftPeriod.to.length > 0 &&
    draftPeriod.from < draftPeriod.to;

  return (
    <fieldset className="min-w-0 xl:w-[27rem]">
      <legend className="mb-2 text-xs font-medium text-white/55">Periodo</legend>
      <div
        className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-black/10 p-1 sm:grid-cols-4"
        role="group"
        aria-label="Periodo de estadísticas"
      >
        {periodOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={selectedPeriod === option.value}
            onClick={() => onPeriodChange(option.value)}
            className={`min-h-9 rounded-md px-2 text-xs transition-colors ${
              selectedPeriod === option.value
                ? "bg-white/10 text-white"
                : "text-white/45 hover:bg-white/[0.04] hover:text-white/75"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {selectedPeriod === "custom" ? (
        <form
          className="mt-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (isValidRange) {
              onApplyCustomPeriod(draftPeriod);
            }
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1.5 text-xs text-white/55">
              <span>Inicio (incluido)</span>
              <input
                type="date"
                required
                value={draftPeriod.from}
                onChange={(event) =>
                  onDraftPeriodChange({ ...draftPeriod, from: event.currentTarget.value })
                }
                className="min-h-10 min-w-0 rounded-lg border border-white/10 bg-[#09090b] px-3 text-sm text-white outline-none focus:border-white/30"
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs text-white/55">
              <span>Fin (excluido)</span>
              <input
                type="date"
                required
                value={draftPeriod.to}
                min={draftPeriod.from || undefined}
                onChange={(event) =>
                  onDraftPeriodChange({ ...draftPeriod, to: event.currentTarget.value })
                }
                className="min-h-10 min-w-0 rounded-lg border border-white/10 bg-[#09090b] px-3 text-sm text-white outline-none focus:border-white/30"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-white/40">
              El inicio se incluye; el fin no se incluye.
            </p>
            <button
              type="submit"
              disabled={!isValidRange}
              className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-medium text-white/75 transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Aplicar periodo
            </button>
          </div>
          {appliedPeriod ? (
            <p className="text-[11px] text-white/45" role="status">
              Periodo local aplicado: {appliedPeriod.from} - {appliedPeriod.to} (fin exclusivo)
            </p>
          ) : null}
        </form>
      ) : null}
    </fieldset>
  );
}