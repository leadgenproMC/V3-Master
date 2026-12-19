"use client";

import { Search, X } from "lucide-react";
import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";
import type {
  LeadFinderPageCopy,
} from "@/features/lead-finder/types/lead-finder-page-copy.types";

interface LeadToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: LeadStatus | "";
  onStatusChange: (value: LeadStatus | "") => void;
  qualification: LeadQualification | "";
  onQualificationChange: (value: LeadQualification | "") => void;
  copy: LeadFinderPageCopy;
}

export default function LeadToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  qualification,
  onQualificationChange,
  copy,
}: LeadToolbarProps) {
  return (
    <div className="grid w-full gap-2 sm:grid-cols-[minmax(220px,1fr)_180px_180px]">
      <div
        className="
          flex
          h-10
          min-w-0
          flex-1
          items-center
          gap-2
          rounded-lg
          border
          border-white/10
          bg-white/[0.04]
          px-3
          transition
          focus-within:border-white/20
          focus-within:bg-white/[0.06]
          sm:w-auto
          sm:flex-none
        "
      >
        <Search
          size={16}
          strokeWidth={1.7}
          className="shrink-0 text-white/35"
        />

        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={copy.search.placeholder}
          aria-label={copy.search.ariaLabel}
          className="
            min-w-0
            flex-1
            bg-transparent
            text-sm
            text-white
            outline-none
            placeholder:text-white/40
          "
        />

        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label={copy.search.clear}
            className="
              shrink-0
              text-white/40
              transition
              hover:text-white
            "
          >
            <X
              size={14}
              strokeWidth={1.5}
            />
          </button>
        )}
      </div>

      <label className="sr-only" htmlFor="lead-status-filter">
        {copy.search.statusLabel}
      </label>
      <select
        id="lead-status-filter"
        value={status}
        onChange={(event) => onStatusChange(event.target.value as LeadStatus | "")}
        className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#090713] px-3 text-sm text-white/75 outline-none transition focus:border-white/25"
      >
        <option value="">{copy.search.allStatuses}</option>
        {Object.values(LeadStatus).map((value) => (
          <option key={value} value={value}>
            {copy.status[value]}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="lead-qualification-filter">
        {copy.search.qualificationLabel}
      </label>
      <select
        id="lead-qualification-filter"
        value={qualification}
        onChange={(event) =>
          onQualificationChange(event.target.value as LeadQualification | "")
        }
        className="h-10 min-w-0 rounded-lg border border-white/10 bg-[#090713] px-3 text-sm text-white/75 outline-none transition focus:border-white/25"
      >
        <option value="">{copy.search.allQualifications}</option>
        {Object.values(LeadQualification).map((value) => (
          <option key={value} value={value}>
            {copy.qualification[value]}
          </option>
        ))}
      </select>
    </div>
  );
}
