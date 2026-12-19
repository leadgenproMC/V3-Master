"use client";

import { useMemo, useState } from "react";

import type { GeneratedLeadDTO } from "@/features/lead-generator/dto/generated-lead.dto";

interface LeadsGeneradosTableProps {
  leads: GeneratedLeadDTO[];
  locale: string;
  dictionary: Record<string, any>;
}

const EMPTY = "—";

function formatQualificationColor(qualification: string | undefined): string {
  switch (qualification) {
    case "Alta oportunidad":
      return "text-[#0CB740]";
    case "Oportunidad":
      return "text-[#6000FC]";
    default:
      return "text-zinc-400";
  }
}

export default function LeadsGeneradosTable({
  leads,
  locale,
  dictionary,
}: LeadsGeneradosTableProps) {
  const t = (key: string, fallback: string) =>
    dictionary.leadsGenerados?.[key] ?? fallback;

  const columnLabel = (key: string, fallback: string) =>
    dictionary.leadsGenerados?.columns?.[key] ?? fallback;

  const [search, setSearch] = useState("");
  const [qualificationFilter, setQualificationFilter] = useState("");

  const qualifications = useMemo(
    () =>
      Array.from(
        new Set(
          leads
            .map((l) => l.qualification)
            .filter((q): q is string => Boolean(q))
        )
      ),
    [leads]
  );

  const filteredLeads = useMemo(() => {
    const searchLower = search.toLowerCase();
    return leads.filter((lead) => {
      const matchesSearch =
        !searchLower ||
        lead.companyName.toLowerCase().includes(searchLower) ||
        lead.niche.toLowerCase().includes(searchLower) ||
        lead.location.toLowerCase().includes(searchLower) ||
        lead.email.toLowerCase().includes(searchLower) ||
        lead.phone.toLowerCase().includes(searchLower) ||
        lead.website.toLowerCase().includes(searchLower) ||
        (lead.name ?? "").toLowerCase().includes(searchLower) ||
        (lead.qualification ?? "").toLowerCase().includes(searchLower);

      const matchesQualification =
        !qualificationFilter || lead.qualification === qualificationFilter;

      return matchesSearch && matchesQualification;
    });
  }, [leads, search, qualificationFilter]);

  if (leads.length === 0) {
    return (
      <section
        className="
          rounded-lg
          border
          border-dashed
          border-white/10
          bg-white/[0.015]
          px-5
          py-12
          min-w-0
        "
      >
        <div className="text-center">
          <p className="text-sm text-white/60">
            {t("emptySubtitle", "Genera leads para que aparezcan aquí")}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-white">
            {t("title", "Leads Generados")}
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            {t("subtitle", "Resultados de la generación en esta sesión")}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder={t("search", "Buscar por empresa, nicho o ubicación")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="
                w-full
                rounded-lg
                border
                border-white/10
                bg-white/[0.04]
                px-4
                h-10
                text-white
                placeholder:text-white/40
                outline-none
                transition-colors
                focus:border-white/25
              "
            />
          </div>

          {qualifications.length > 0 && (
            <select
              value={qualificationFilter}
              onChange={(e) => setQualificationFilter(e.target.value)}
              className="
                h-10
                rounded-lg
                border
                border-white/10
                bg-[#090713]
                px-3
                text-sm
                text-white/75
                outline-none
                transition-colors
                focus:border-white/25
              "
            >
              <option value="">
                {t("filterQualification", "Filtrar por cualificación")}
              </option>
              {qualifications.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#080611]/70">
        <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] bg-white/[0.025] sticky top-0 z-10">
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("companyName", "Empresa")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("website", "Website")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("email", "Email")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("phone", "Teléfono")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("contactPerson", "Persona de contacto")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("niche", "Nicho")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("location", "Ubicación")}
              </th>
              <th
                className="px-4 py-3 text-[10px] uppercase tracking-[0.1em] text-white/40 font-medium"
              >
                {columnLabel("qualification", "Cualificación")}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredLeads.map((lead) => (
              <tr
                key={lead.companyName + lead.email + lead.phone}
                className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"
              >
                <td className="px-4 py-3 text-sm text-white truncate max-w-[140px]">
                  {lead.companyName || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[120px]">
                  {lead.website || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[140px]">
                  {lead.email || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[120px]">
                  {lead.phone || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[120px]">
                  {lead.name || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[100px]">
                  {lead.niche || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 truncate max-w-[100px]">
                  {lead.location || EMPTY}
                </td>
                <td className="px-4 py-3 text-sm">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border ${formatQualificationColor(lead.qualification)} border-current`}
                  >
                    {lead.qualification || EMPTY}
                  </span>
                </td>
              </tr>
            ))}
            {filteredLeads.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-zinc-400"
                >
                  {t("noData", "Sin resultados")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </section>
  );
}
