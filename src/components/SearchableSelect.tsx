'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, X, Loader2 } from 'lucide-react';

export interface SelectOption {
  id: string;
  title: string;
  subtitle?: string;
}

interface SearchableSelectProps {
  label: string;
  placeholder: string;
  value: SelectOption | null;
  onChange: (option: SelectOption | null) => void;
  onSearch: (query: string) => Promise<SelectOption[]>;
  initialOptions?: SelectOption[];
  emptyMessage?: string;
}

export default function SearchableSelect({
  label,
  placeholder,
  value,
  onChange,
  onSearch,
  initialOptions = [],
  emptyMessage = 'Nenhum resultado encontrado.',
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<SelectOption[]>(initialOptions);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await onSearch(query);
        if (active) setOptions(res);
      } finally {
        if (active) setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open, onSearch]);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
        {label}
      </label>

      <div
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs bg-white border rounded-lg cursor-pointer transition ${
          open
            ? 'border-primary-600 ring-2 ring-primary-500/20'
            : 'border-neutral-300 hover:border-neutral-400'
        }`}
      >
        <div className="min-w-0 flex-1">
          {value ? (
            <div>
              <span className="font-semibold text-neutral-900 block truncate">
                {value.title}
              </span>
              {value.subtitle && (
                <span className="text-[11px] text-neutral-500 block truncate">
                  {value.subtitle}
                </span>
              )}
            </div>
          ) : (
            <span className="text-neutral-400">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="p-1 rounded hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700"
              title="Limpar seleção"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className="w-4 h-4 text-neutral-400" />
        </div>
      </div>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-white border border-neutral-200 rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-neutral-100 flex items-center gap-2 bg-neutral-50">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite para pesquisar..."
              className="w-full text-xs bg-transparent focus:outline-none text-neutral-900 placeholder:text-neutral-400"
            />
            {loading && <Loader2 className="w-3.5 h-3.5 text-primary-600 animate-spin shrink-0" />}
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-neutral-100">
            {options.length === 0 ? (
              <div className="p-4 text-center text-xs text-neutral-400">
                {loading ? 'Buscando...' : emptyMessage}
              </div>
            ) : (
              options.map((opt) => {
                const selected = value?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 text-xs transition hover:bg-neutral-50 ${
                      selected ? 'bg-primary-50 text-primary-900' : 'text-neutral-800'
                    }`}
                  >
                    <span className="font-semibold block truncate">{opt.title}</span>
                    {opt.subtitle && (
                      <span className="text-[11px] text-neutral-500 block truncate mt-0.5">
                        {opt.subtitle}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
