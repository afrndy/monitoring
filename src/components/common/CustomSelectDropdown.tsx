import React, { useState, useEffect, useRef, useMemo } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface CustomSelectDropdownProps {
  value: string;
  onChange: (val: string) => void;
  options: (string | { label: string; value: string })[];
  placeholder?: string;
  className?: string;
}

export const CustomSelectDropdown: React.FC<CustomSelectDropdownProps> = ({
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  className = ""
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const formattedOptions = useMemo(() => {
    return options.map(opt => typeof opt === "string" ? { label: opt, value: opt } : opt);
  }, [options]);

  const selectedOption = formattedOptions.find(o => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border border-slate-800 focus:outline-none focus:border-indigo-500 flex items-center justify-between cursor-pointer text-left ${className}`}
      >
        <span className={selectedOption && selectedOption.value ? "text-slate-200 font-medium" : "text-slate-500"}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180 text-indigo-400" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-[#18181b] border border-slate-700/80 rounded-xl shadow-2xl max-h-52 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
          {formattedOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                value === opt.value
                  ? "bg-indigo-500/20 text-indigo-400 font-bold border border-indigo-500/30"
                  : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
              }`}
            >
              <span>{opt.label}</span>
              {value === opt.value && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
