import { useMemo, useState } from 'react';
import { ChevronDown, Filter, RotateCcw, X } from 'lucide-react';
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
  hasCdm: boolean;
  filterDefs: FilterDef[];
  filterState: Record<number, Set<string>>;
  onToggleFilterValue: (col: number, val: string) => void;
  onClearFilterCol: (col: number) => void;
  onResetFilters: () => void;
  filteredCount: number;
  totalCount: number;
}

function MultiFilterDropdown({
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

  const filteredOpts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return def.options;
    return def.options.filter((o) => o.toLowerCase().includes(q));
  }, [def.options, search]);

  return (
    <div className="rounded border border-hairline bg-canvas">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-medium text-ink"
      >
        <span className="truncate">{def.label}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-ink-soft">
          {selected.size > 0 && <span className="font-mono text-accent">{selected.size}</span>}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>
      {expanded && (
        <div className="space-y-1.5 border-t border-hairline bg-panel p-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${def.label}…`}
              aria-label={`Search ${def.label}`}
              className="w-full rounded border border-hairline bg-canvas px-2 py-1 text-[11px] text-ink focus:border-accent focus:outline-none"
            />
            {selected.size > 0 && (
              <button type="button" onClick={onClear} className="shrink-0 text-[11px] text-accent hover:underline">
                Clear
              </button>
            )}
          </div>
          <div className="max-h-[160px] space-y-0.5 overflow-y-auto">
            {filteredOpts.map((opt) => (
              <label key={opt} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-panel-subtle">
                <input
                  type="checkbox"
                  checked={selected.has(opt)}
                  onChange={() => onToggle(opt)}
                  className="accent-accent"
                />
                <span className="truncate text-ink">{opt}</span>
              </label>
            ))}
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
  hasCdm,
  filterDefs,
  filterState,
  onToggleFilterValue,
  onClearFilterCol,
  onResetFilters,
  filteredCount,
  totalCount,
}: FilterSidebarProps) {
  const activeFilterCount = Object.values(filterState).reduce((acc, s) => acc + s.size, 0);

  if (!open) return null;

  const panelBody = (
    <div className="flex h-full max-h-screen flex-col bg-panel">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Filter className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Filters</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-ink-soft hover:bg-panel-subtle hover:text-ink"
          aria-label="Close filter sidebar"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 overflow-y-auto p-4">
        <div className="space-y-1.5">
          <label htmlFor="masterySourceSelect" className="block text-xs font-semibold text-ink">
            Skill mastery source
          </label>
          <select
            id="masterySourceSelect"
            value={masterySource}
            onChange={(e) => onChangeMasterySource(e.target.value as MasterySource)}
            className="w-full rounded border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="scoring">Bebras tier scoring (%)</option>
            <option value="cdm" disabled={!hasCdm}>
              CDM DINA mastery {hasCdm ? '(ready)' : '(run CDM first)'}
            </option>
          </select>
          <p className="text-[11px] leading-snug text-ink-soft">
            Applies to skill averages, schools, clusters, support list, and recommendations.
          </p>
        </div>

        <div className="border-t border-hairline pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">
              Cohort filters{' '}
              <span className="font-mono font-normal text-ink-soft tabular-nums">
                {filteredCount}/{totalCount}
              </span>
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
          </div>

          {filterDefs.length === 0 ? (
            <p className="text-xs text-ink-soft">Load a raw dataset to populate searchable filters.</p>
          ) : (
            <div className="space-y-2">
              {filterDefs.map((def) => (
                <MultiFilterDropdown
                  key={def.col}
                  def={def}
                  selected={filterState[def.col] ?? new Set()}
                  onToggle={(v) => onToggleFilterValue(def.col, v)}
                  onClear={() => onClearFilterCol(def.col)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className="no-print hidden w-[264px] shrink-0 border-l border-hairline bg-panel lg:block"
        aria-label="Filters and mastery source"
      >
        <div className="sticky top-0 h-screen">{panelBody}</div>
      </aside>
      <div className="no-print fixed inset-0 z-40 flex justify-end lg:hidden">
        <div className="fixed inset-0 bg-ink/30" onClick={onClose} aria-hidden="true" />
        <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-l border-hairline bg-panel shadow-xl">
          {panelBody}
        </aside>
      </div>
    </>
  );
}
