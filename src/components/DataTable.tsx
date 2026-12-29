import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import { parseNumericCell, triggerCsvDownload } from '../lib/parser';

export interface DataTableProps {
  headers: string[];
  rows: (string | number | null | undefined)[][];
  filename?: string;
  numericCols?: number[];
  maxHeightClass?: string;
  cellClassName?: (rowIdx: number, colIdx: number, value: string) => string;
  cellStyle?: (rowIdx: number, colIdx: number, value: string) => React.CSSProperties | undefined;
  emptyMessage?: string;
  pageSize?: number;
  title?: string;
  compact?: boolean;
  exportMetadata?: Record<string, string>;
}

export function DataTable({
  headers,
  rows,
  filename,
  numericCols,
  maxHeightClass = 'max-h-[420px]',
  cellClassName,
  cellStyle,
  emptyMessage = 'No matching rows.',
  pageSize = 250,
  title,
  compact = false,
  exportMetadata,
}: DataTableProps) {
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [filters, setFilters] = useState<Record<number, string>>({});
  const [showAll, setShowAll] = useState(false);

  const showFilterRow = rows.length > 10;

  const autoNumeric = useMemo(() => {
    if (numericCols) return new Set(numericCols);
    const set = new Set<number>();
    headers.forEach((_, cIdx) => {
      let numCount = 0;
      let total = 0;
      for (let r = 0; r < Math.min(rows.length, 30); r++) {
        const s = String(rows[r]?.[cIdx] ?? '').trim();
        if (!s || s === '—' || s === '-') continue;
        total++;
        if (parseNumericCell(s) !== null) numCount++;
      }
      if (total > 0 && numCount / total >= 0.7) set.add(cIdx);
    });
    return set;
  }, [headers, rows, numericCols]);

  const indexedFiltered = useMemo(() => {
    const activeFilters = Object.entries(filters)
      .map(([k, v]) => [Number(k), v.trim().toLowerCase()] as const)
      .filter(([, v]) => v !== '');

    let list = rows.map((row, originalIdx) => ({ row, originalIdx }));
    if (activeFilters.length > 0) {
      list = list.filter(({ row }) =>
        activeFilters.every(([col, q]) =>
          String(row[col] ?? '')
            .toLowerCase()
            .includes(q),
        ),
      );
    }

    if (sortCol !== null) {
      const dir = sortDir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        const av = String(a.row[sortCol] ?? '');
        const bv = String(b.row[sortCol] ?? '');
        const an = parseNumericCell(av);
        const bn = parseNumericCell(bv);
        if (an !== null && bn !== null) return (an - bn) * dir;
        if (an !== null) return -1 * dir;
        if (bn !== null) return 1 * dir;
        return av.localeCompare(bv) * dir;
      });
    }
    return list;
  }, [rows, filters, sortCol, sortDir]);

  const visibleRows = showAll ? indexedFiltered : indexedFiltered.slice(0, pageSize);

  const toggleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colIdx);
      setSortDir('asc');
    }
  };

  const handleDownload = () => {
    const metaEntries = exportMetadata ? Object.entries(exportMetadata) : [];
    const out =
      metaEntries.length > 0
        ? [
            [...headers, ...metaEntries.map(([k]) => k)],
            ...indexedFiltered.map((x) => [...x.row, ...metaEntries.map(([, v]) => v)]),
          ]
        : [headers, ...indexedFiltered.map((x) => x.row)];
    triggerCsvDownload(out, filename || 'table_export.csv');
  };

  return (
    <div className="space-y-2">
      {(title || filename || showFilterRow) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
          <div className="flex items-center gap-2">
            {title && <span className="font-semibold text-ink">{title}</span>}
            {title && <span aria-hidden="true">·</span>}
            <span className="font-mono tabular-nums">
              {indexedFiltered.length} of {rows.length} rows
            </span>
          </div>
          {filename && (
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded border border-hairline bg-panel px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
          )}
        </div>
      )}

      <div className={`overflow-auto rounded border border-hairline bg-panel ${maxHeightClass}`}>
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-panel-subtle">
            <tr>
              {headers.map((h, cIdx) => {
                const isNum = autoNumeric.has(cIdx);
                const active = sortCol === cIdx;
                return (
                  <th
                    key={`${h}-${cIdx}`}
                    scope="col"
                    className={`border-b border-hairline font-semibold text-ink ${
                      compact ? 'px-2 py-1.5' : 'px-3 py-2'
                    } ${isNum ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(cIdx)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-accent ${
                        isNum ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{h}</span>
                      {active ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 shrink-0 opacity-35" aria-hidden="true" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
            {showFilterRow && (
              <tr className="bg-panel">
                {headers.map((h, cIdx) => (
                  <th key={`filter-${cIdx}`} className="border-b border-hairline px-2 py-1 font-normal">
                    <input
                      type="text"
                      value={filters[cIdx] ?? ''}
                      onChange={(e) => setFilters((prev) => ({ ...prev, [cIdx]: e.target.value }))}
                      placeholder="Filter…"
                      aria-label={`Filter ${h}`}
                      className="w-full min-w-[60px] rounded border border-hairline bg-canvas px-1.5 py-0.5 text-[11px] font-normal text-ink placeholder:text-ink-soft/60 focus:border-accent focus:outline-none"
                    />
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-hairline/70">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={headers.length} className="px-4 py-6 text-center text-ink-soft">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map(({ row, originalIdx }, rIdx) => (
                <tr key={originalIdx} className="hover:bg-panel-subtle/50">
                  {headers.map((_, cIdx) => {
                    const str = row[cIdx] === null || row[cIdx] === undefined ? '—' : String(row[cIdx]);
                    const isNum = autoNumeric.has(cIdx);
                    const extraCls = cellClassName ? cellClassName(originalIdx, cIdx, str) : '';
                    const extraStyle = cellStyle ? cellStyle(originalIdx, cIdx, str) : undefined;
                    return (
                      <td
                        key={`${rIdx}-${cIdx}`}
                        style={extraStyle}
                        className={`${compact ? 'px-2 py-1' : 'px-3 py-1.5'} ${
                          isNum ? 'text-right font-mono tabular-nums' : 'text-left'
                        } ${extraCls}`}
                      >
                        {str}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {indexedFiltered.length > pageSize && !showAll && (
        <div className="flex items-center justify-between text-xs text-ink-soft">
          <span>
            Showing first {pageSize} of {indexedFiltered.length} rows.
          </span>
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
          >
            Show all rows
          </button>
        </div>
      )}
    </div>
  );
}
