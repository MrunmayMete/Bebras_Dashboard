import { AlertCircle, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import {
  ROLE_DEFS,
  type DuplicateGroup,
  type FrameworkData,
  type LogEntry,
  type LogPhase,
  type PlaceholderUsernameRow,
  type RoleColumns,
  type RoleKey,
} from '../lib/types';

interface LogTabProps {
  logs: LogEntry[];
  rawHeader: string[];
  roleCols: RoleColumns;
  colOverrides: Partial<Record<RoleKey, number>>;
  onChangeColOverride: (key: RoleKey, col: number) => void;
  onResetColOverrides: () => void;
  framework: FrameworkData | null;
  questionOverrides: Record<number, number>;
  onChangeQuestionOverride: (fwIdx: number, col: number) => void;
  onResetQuestionOverrides: () => void;
  duplicateGroups: DuplicateGroup[];
  blankUsernameRows: number;
  placeholderUsernameRows: PlaceholderUsernameRow[];
  duplicatesRemoved: number;
}

const PHASE_LABELS: Record<LogPhase, string> = {
  raw: 'Stage 1 — Raw dataset & column detection',
  framework: 'Stage 1 — Q-matrix framework parsing',
  match: 'Stage 2 — Question matching & tiering',
  cdm: 'Stage 3 — CDM processing',
};

export function LogTab({
  logs,
  rawHeader,
  roleCols,
  colOverrides,
  onChangeColOverride,
  onResetColOverrides,
  framework,
  questionOverrides,
  onChangeQuestionOverride,
  onResetQuestionOverrides,
  duplicateGroups,
  blankUsernameRows,
  placeholderUsernameRows,
  duplicatesRemoved,
}: LogTabProps) {
  const phases: LogPhase[] = ['raw', 'framework', 'match', 'cdm'];

  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Processing Log</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Audit every automatic column match, deduplication decision, and question tier assignment — override any mapping directly.
        </p>
      </div>

      {/* Deduplication audit */}
      <section className="rounded border border-hairline bg-panel p-5">
        <h2 className="font-serif text-lg font-medium text-ink">Deduplication audit</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded border border-hairline bg-canvas p-3">
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Duplicate rows removed</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{duplicatesRemoved}</div>
            <div className="text-[11px] text-ink-soft">Last occurrence kept per username</div>
          </div>
          <div className="rounded border border-hairline bg-canvas p-3">
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Blank usernames kept</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{blankUsernameRows}</div>
            <div className="text-[11px] text-ink-soft">Never merged as duplicates</div>
          </div>
          <div className="rounded border border-hairline bg-canvas p-3">
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Placeholder usernames kept</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {placeholderUsernameRows.length}
            </div>
            <div className="text-[11px] text-ink-soft">e.g. NA, 0, test kept separate</div>
          </div>
        </div>
        {duplicateGroups.length > 0 && (
          <div className="mt-3 text-xs text-ink-soft">
            Repeated usernames:{' '}
            <span className="font-mono text-ink">
              {duplicateGroups.map((g) => `${g.username} (×${g.rows.length})`).join(', ')}
            </span>
          </div>
        )}
      </section>

      {/* Column mapping overrides */}
      {rawHeader.length > 0 && (
        <section className="rounded border border-hairline bg-panel p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">Column mapping overrides</h2>
            {Object.keys(colOverrides).length > 0 && (
              <button
                type="button"
                onClick={onResetColOverrides}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset overrides
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROLE_DEFS.map((role) => (
              <label key={role.key} className="block space-y-1 text-xs">
                <span className="font-medium text-ink">{role.label}</span>
                <select
                  value={roleCols[role.key]}
                  onChange={(e) => onChangeColOverride(role.key, Number(e.target.value))}
                  className="w-full rounded border border-hairline bg-canvas px-2 py-1.5 text-ink"
                >
                  <option value={-1}>— Not present —</option>
                  {rawHeader.map((h, i) => (
                    <option key={`${h}-${i}`} value={i}>
                      [{i}] {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Question overrides */}
      {framework && rawHeader.length > 0 && (
        <section className="rounded border border-hairline bg-panel p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">Question mapping overrides</h2>
            {Object.keys(questionOverrides).length > 0 && (
              <button
                type="button"
                onClick={onResetQuestionOverrides}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset overrides
              </button>
            )}
          </div>
          <div className="grid max-h-[300px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {framework.questionNames.map((qn, idx) => (
              <label key={`${qn}-${idx}`} className="block space-y-1 text-xs">
                <span className="block truncate font-medium text-ink">{qn}</span>
                <select
                  value={questionOverrides[idx] ?? rawHeader.findIndex((h) => h.toLowerCase().trim() === qn.toLowerCase().trim())}
                  onChange={(e) => onChangeQuestionOverride(idx, Number(e.target.value))}
                  className="w-full rounded border border-hairline bg-canvas px-2 py-1 text-ink"
                >
                  <option value={-1}>— Unmatched —</option>
                  {rawHeader.map((h, i) => (
                    <option key={`${h}-${i}`} value={i}>
                      [{i}] {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Step-by-step trace */}
      <div className="space-y-4">
        {phases.map((phase) => {
          const items = logs.filter((l) => l.phase === phase);
          if (items.length === 0) return null;
          return (
            <section key={phase} className="rounded border border-hairline bg-panel p-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-soft">
                {PHASE_LABELS[phase]}
              </h3>
              <ul className="space-y-1.5 text-xs">
                {items.map((l, i) => {
                  const Icon =
                    l.level === 'ok'
                      ? CheckCircle2
                      : l.level === 'warn' || l.level === 'err'
                        ? AlertCircle
                        : Info;
                  const cls =
                    l.level === 'ok'
                      ? 'text-accent'
                      : l.level === 'warn'
                        ? 'text-amber'
                        : l.level === 'err'
                          ? 'text-rust'
                          : 'text-slate-blue';
                  return (
                    <li key={i} className="flex items-start gap-2">
                      <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cls}`} aria-hidden="true" />
                      <span className="text-ink">{l.text}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
