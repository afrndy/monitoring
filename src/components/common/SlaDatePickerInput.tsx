import React, { useState, useEffect, useRef, useMemo } from "react";
import { Calendar, ChevronDown, ChevronUp, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface SlaDatePickerInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  currentLanguage?: string;
}

export const SlaDatePickerInput: React.FC<SlaDatePickerInputProps> = ({ label, value, onChange, currentLanguage }) => {
  const { language } = useLanguage();
  const [eventLang, setEventLang] = useState<string | null>(null);

  useEffect(() => {
    const handleLangChange = (e: any) => {
      if (e.detail === "en" || e.detail === "id") {
        setEventLang(e.detail);
      }
    };
    window.addEventListener("app_language_change" as any, handleLangChange);
    return () => window.removeEventListener("app_language_change" as any, handleLangChange);
  }, []);

  const htmlLang = typeof document !== "undefined" ? document.documentElement.getAttribute("lang") : null;
  const storageLang = typeof localStorage !== "undefined" ? localStorage.getItem("app_language") : null;

  const activeLang = eventLang
    || (currentLanguage && (currentLanguage === "en" || currentLanguage === "id") ? currentLanguage : null)
    || (htmlLang === "en" || htmlLang === "id" ? htmlLang : null)
    || (storageLang === "en" || storageLang === "id" ? storageLang : null)
    || language
    || "en";

  const isId = activeLang === "id";

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"days" | "months">("days");

  const parsedDate = useMemo(() => {
    if (!value) return new Date();
    const parts = value.split("-");
    if (parts.length === 3) {
      const y = parseInt(parts[0]);
      const m = parseInt(parts[1]) - 1;
      const d = parseInt(parts[2]);
      return new Date(y, m, d);
    }
    return new Date();
  }, [value]);

  const [currentYear, setCurrentYear] = useState<number>(parsedDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(parsedDate.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(parsedDate.getDate());

  useEffect(() => {
    if (value) {
      const parts = value.split("-");
      if (parts.length === 3) {
        const y = parseInt(parts[0]);
        const m = parseInt(parts[1]) - 1;
        const d = parseInt(parts[2]);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          setCurrentYear(y);
          setCurrentMonth(m);
          setSelectedDay(d);
        }
      }
    }
  }, [value]);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const availableYears = useMemo(() => {
    const currentSysYear = new Date().getFullYear();
    const maxYear = Math.max(currentSysYear, currentYear);
    const minYear = 2020;
    const years: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  const monthNamesId = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni", 
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const monthNamesEn = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];
  const monthNames = isId ? monthNamesId : monthNamesEn;

  const monthShortNamesId = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
  ];
  const monthShortNamesEn = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  const monthShortNames = isId ? monthShortNamesId : monthShortNamesEn;

  const dayHeadersId = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const dayHeadersEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayHeaders = isId ? dayHeadersId : dayHeadersEn;

  const daysInMonth = useMemo(() => {
    return new Date(currentYear, currentMonth + 1, 0).getDate();
  }, [currentYear, currentMonth]);

  const firstDayOfWeek = useMemo(() => {
    return new Date(currentYear, currentMonth, 1).getDay();
  }, [currentYear, currentMonth]);

  const handleSelectDay = (day: number) => {
    setSelectedDay(day);
    const mStr = String(currentMonth + 1).padStart(2, "0");
    const dStr = String(day).padStart(2, "0");
    onChange(`${currentYear}-${mStr}-${dStr}`);
    setIsOpen(false);
  };

  const handleApplyMonthYear = () => {
    setViewMode("days");
    const validDay = Math.min(selectedDay, daysInMonth);
    const mStr = String(currentMonth + 1).padStart(2, "0");
    const dStr = String(validDay).padStart(2, "0");
    onChange(`${currentYear}-${mStr}-${dStr}`);
  };

  const formattedDisplay = useMemo(() => {
    if (!value) return "-- / -- / ----";
    const parts = value.split("-");
    if (parts.length === 3) {
      return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
    }
    return value;
  }, [value]);

  return (
    <div className="space-y-1.5 relative" ref={popoverRef}>
      <label className="text-xs text-slate-400 font-semibold flex items-center gap-1">
        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
        {label}
      </label>
      <div 
        onClick={() => {
          setIsOpen(!isOpen);
          setViewMode("days");
        }}
        className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 hover:border-indigo-500/50 focus:border-indigo-500 font-mono cursor-pointer flex justify-between items-center transition-all select-none"
      >
        <span className="font-bold text-slate-200">{formattedDisplay}</span>
        <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-[#18181b] border border-slate-700/90 rounded-2xl p-4 shadow-2xl w-72 text-slate-200 animate-fade-in">
          <div className="flex justify-between items-center pb-3 mb-3 border-b border-slate-800">
            <button
              type="button"
              onClick={() => {
                if (currentMonth === 0) {
                  setCurrentMonth(11);
                  setCurrentYear(prev => prev - 1);
                } else {
                  setCurrentMonth(prev => prev - 1);
                }
              }}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <ChevronDown className="w-4 h-4 rotate-90" />
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === "days" ? "months" : "days")}
              className="bg-slate-800/80 hover:bg-slate-700 text-white px-3 py-1 rounded-lg font-extrabold text-xs flex items-center gap-1.5 transition-all border border-slate-700"
            >
              <span>{monthNames[currentMonth]} {currentYear}</span>
              {viewMode === "days" ? <ChevronDown className="w-3.5 h-3.5 text-indigo-400" /> : <ChevronUp className="w-3.5 h-3.5 text-indigo-400" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentMonth === 11) {
                  setCurrentMonth(0);
                  setCurrentYear(prev => prev + 1);
                } else {
                  setCurrentMonth(prev => prev + 1);
                }
              }}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <ChevronDown className="w-4 h-4 -rotate-90" />
            </button>
          </div>

          {viewMode === "months" && (
            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{isId ? "Pilih Tahun" : "Select Year"}</label>
                <select
                  value={currentYear}
                  onChange={(e) => setCurrentYear(Number(e.target.value))}
                  className="w-full bg-[#27272a] text-white py-2 px-3 rounded-xl text-xs font-bold border border-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {availableYears.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{isId ? "Pilih Bulan" : "Select Month"}</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {monthNames.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentMonth(idx)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        currentMonth === idx
                          ? "bg-indigo-600 text-white shadow-md border border-indigo-400"
                          : "bg-[#27272a] text-slate-300 hover:bg-slate-700 border border-slate-800"
                      }`}
                    >
                      {monthShortNames[idx]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleApplyMonthYear}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold rounded-xl transition-all shadow-lg shadow-indigo-600/30 cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wide"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isId ? "Pilih (Kembali ke Tanggal)" : "Select (Back to Calendar)"}
                </button>
              </div>
            </div>
          )}

          {viewMode === "days" && (
            <div className="space-y-2">
              <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-slate-400 pb-1 border-b border-slate-800">
                {dayHeaders.map((dh, idx) => (
                  <span key={idx}>{dh}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="py-1.5 text-center text-xs text-transparent">.</div>
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const isSelected = dayNum === selectedDay && parsedDate.getMonth() === currentMonth && parsedDate.getFullYear() === currentYear;
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => handleSelectDay(dayNum)}
                      className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        isSelected 
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30" 
                          : "text-slate-200 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
