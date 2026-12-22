import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, RotateCcw, X } from 'lucide-react';
import type { CdmValidityStatus } from '../lib/cdmProvenance';
import type { MasterySource } from '../lib/types';

export interface FilterDef {
  col: number;
  label: string;
  options: string[];
}

interface FilterSidebarProps {
  open: boolean;
  onClose: () => void;
  masterySource: MasterySource;
  onChangeMasterySource: (source: MasterySource) => void;
  cdmStatus: CdmValidityStatus;
  filterDefs: FilterDef[];
  filterState: Record<number, Set<string>>;
  onToggleFilterValue: (col: number, val: string) => void;
  onClearFilterCol: (col: number) => void;
  onResetFilters: () => void;
  filteredCount: number;
  totalCount: number;
}

function TopFilterDropdown({
  def,
  selected,
  onToggle,
  onClear,
}: {
  def: FilterDef;
  selected: Set<string>;
  onToggle: (val: string) => void;
  onClear: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [expanded]);

  const filteredOpts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return def.options;
    return def.options.filter((o) => o.toLowerCase().includes(q));
  }, [def.options, search]);

  const hasSelection = selected.size > 0;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          hasSelection
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-hairline bg-canvas text-ink hover:border-accent/60'
        }`}
      >
        <span className="max-w-[140px] truncate">{def.label}</span>
        {hasSelection && <span className="font-mono text-[11px] font-semibold">({selected.size})</span>}
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-[236px] rounded border border-hairline bg-panel p-2 shadow-lg">
          <div className="mb-1.5 flex items-center gap-1.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${def.label}…`}
              aria-label={`Search ${def.label}`}
              autoFocus
              className="w-full rounded border border-hairline bg-canvas px-2 py-1 text-[11px] text-ink focus:border-accent focus:outline-none"
            />
            {hasSelection && (
              <button
                type="button"
                onClick={onClear}
                className="shrink-0 text-[11px] font-medium text-accent hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-[200px] space-y-0.5 overflow-y-auto">
            {filteredOpts.length === 0 ? (
              <div className="px-1.5 py-2 text-[11px] text-ink-soft">No matches</div>
            ) : (
              filteredOpts.map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-panel-subtle"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(opt)}
                    onChange={() => onToggle(opt)}
                    className="accent-accent"
                  />
                  <span className="truncate text-ink">{opt}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FilterSidebar({
  open,
  onClose,
  masterySource,
  onChangeMasterySource,
  cdmStatus,
  filterDefs,
  filterState,
  onToggleFilterValue,
  onClearFilterCol,
  onResetFilters,
  filteredCount,
  totalCount,
}: FilterSidebarProps) {
  const activeFilterCount = Object.values(filterState).reduce((acc, s) => acc + s.size, 0);
  const cdmReady = cdmStatus === 'current';
  const cdmOptionNote =
    cdmStatus === 'current'
      ? '(current)'
      : cdmStatus === 'stale'
        ? '(stale — re-run CDM)'
        : cdmStatus === 'unavailable'
          ? '(provenance unavailable)'
          : '(run CDM first)';

  if (!open) return null;

  return (
    <div
      className="no-print border-b border-hairline bg-panel px-4 py-2 lg:px-6"
      aria-label="Filters and mastery source"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label htmlFor="masterySourceSelect" className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
              Source
            </label>
            <select
              id="masterySourceSelect"
              value={masterySource}
              onChange={(e) => onChangeMasterySource(e.target.value as MasterySource)}
              className="rounded border border-hairline bg-canvas px-2 py-1 text-xs font-medium text-ink focus:border-accent focus:outline-none"
            >
              <option value="scoring">Bebras tier scoring (%)</option>
              <option value="cdm" disabled={!cdmReady}>
                CDM DINA mastery {cdmOptionNote}
              </option>
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 text-xs">
            <span className="font-mono text-ink-soft tabular-nums">
              {filteredCount}/{totalCount} students
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-ink-soft hover:bg-panel-subtle hover:text-ink"
              aria-label="Close filter bar"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {filterDefs.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {filterDefs.map((def) => (
              <TopFilterDropdown
                key={def.col}
                def={def}
                selected={filterState[def.col] ?? new Set()}
                onToggle={(v) => onToggleFilterValue(def.col, v)}
                onClear={() => onClearFilterCol(def.col)}
              />
            ))}
          </div>
        ) : (
          <div className="text-xs text-ink-soft">Load a raw file to filter.</div>
        )}
      </div>
    </div>
  );
}
