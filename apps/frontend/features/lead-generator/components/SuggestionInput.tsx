"use client";

import { useEffect, useRef, useState } from "react";

interface SuggestionInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  suggestions: string[];
  id: string;
}

export default function SuggestionInput({
  value,
  onChange,
  placeholder,
  suggestions,
  id,
}: SuggestionInputProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filteredSuggestions = suggestions
    .filter((suggestion) =>
      suggestion.toLowerCase().includes(value.trim().toLowerCase())
    )
    .slice(0, 8);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  function handleSelect(suggestion: string) {
    onChange(suggestion);
    setOpen(false);
  }

  return (
    <div
      ref={containerRef}
      className="relative"
    >
      <input
        id={id}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        autoComplete="off"
        className="
          w-full
          rounded-lg
          border
          border-white/10
          bg-black/20
          px-4
          py-3
          text-white
          outline-none
          transition-all
          duration-200
          placeholder:text-zinc-500
          focus:border-[#6000FC]/50
          focus:bg-[#6000FC]/[0.04]
        "
      />

      {open && filteredSuggestions.length > 0 && (
        <div
          className="
            absolute
            left-0
            right-0
            top-full
            z-50
            mt-2
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-zinc-900
            shadow-2xl
            shadow-black/40
          "
        >
          {filteredSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onMouseDown={(event) => {
                event.preventDefault();
                handleSelect(suggestion);
              }}
              className="
                block
                w-full
                px-4
                py-3
                text-left
                text-sm
                text-zinc-300
                transition-all
                duration-150
                hover:bg-[#6000FC]/[0.10]
                hover:text-white
              "
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
