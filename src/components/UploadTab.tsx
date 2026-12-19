import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Layers,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CsvLibraryEntry,
  FrameworkCandidate,
  PendingUnassignedFile,
  PendingXlsxSheet,
} from '../lib/types';

interface UploadTabProps {
  library: CsvLibraryEntry[];
  activeRawId: number | null;
  activeFrameworkId: number | null;
  pendingXlsxSheets: PendingXlsxSheet[];
  pendingUnassigned: PendingUnassignedFile[];
  frameworkCandidates: FrameworkCandidate[];
  showFrameworkWizard: boolean;
  showRawReconsiderBanner: boolean;
  usingResolvedQ: string | null;
  uploadError: string | null;
  onFilesSelected: (files: FileList) => void;
  onLoadSampleData: () => void;
  onSelectActiveRaw: (id: number) => void;
  onSelectActiveFramework: (id: number) => void;
  onRemoveLibraryItem: (id: number) => void;
  onConfirmXlsxSheet: (id: number, role: 'raw' | 'framework' | 'skip') => void;
  onAssignUnassigned: (id: number, role: 'raw' | 'framework' | 'skip') => void;
  onWizardUseDefaults: () => void;
  onWizardGoToCompareQ: () => void;
  onDismissRawReconsider: () => void;
  onOpenDashboard: () => void;
}

export function UploadTab({
  library,
  activeRawId,
  activeFrameworkId,
  pendingXlsxSheets,
  pendingUnassigned,
  frameworkCandidates,
  showFrameworkWizard,
  showRawReconsiderBanner,
  usingResolvedQ,
  uploadError,
  onFilesSelected,
  onLoadSampleData,
  onSelectActiveRaw,
  onSelectActiveFramework,
  onRemoveLibraryItem,
  onConfirmXlsxSheet,
  onAssignUnassigned,
  onWizardUseDefaults,
  onWizardGoToCompareQ,
  onDismissRawReconsider,
  onOpenDashboard,
}: UploadTabProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const rawFiles = library.filter((f) => f.role === 'raw');
  const fwFiles = library.filter((f) => f.role === 'framework');
  const hasRaw = activeRawId !== null;
  const hasFw = activeFrameworkId !== null || usingResolvedQ !== null;
  const ready = hasRaw && hasFw;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Data Upload</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Load one or more Bebras raw score files and Q-matrix framework files (CSV or Excel) to begin analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSampleData}
            className="inline-flex items-center gap-2 rounded border border-hairline bg-panel px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <FlaskConical className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Load sample data
          </button>
          {ready && (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              Open Dashboard
            </button>
          )}
        </div>
      </div>

      {/* 3-step setup progress card */}
      <section className="rounded border border-hairline bg-panel p-5" aria-label="Setup steps">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Upload raw scores',
              desc: 'Student-level Bebras CSV/Excel export with question columns between Team Leader Standard and Team Rank.',
              done: hasRaw,
            },
            {
              step: '02',
              title: 'Upload Q-matrix framework',
              desc: 'Maps each question row to the 8 Bebras computational thinking skills (0/1). Upload multiple to compare disagreements.',
              done: hasFw,
            },
            {
              step: '03',
              title: 'Explore insights',
              desc: 'Inspect descriptive, diagnostic, and prescriptive views, run DINA CDM, t-tests, and print the report.',
              done: ready,
            },
          ].map((s) => (
            <div key={s.step} className="rounded border border-hairline bg-canvas p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-medium text-ink-soft">STEP {s.step}</span>
                {s.done && (
                  <span className="inline-flex items-center gap-1 font-medium text-accent">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Done
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-sm font-semibold text-ink">{s.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {showRawReconsiderBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-amber/40 bg-amber-soft p-4 text-xs text-ink">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
            <div>
              <span className="font-semibold">Raw dataset switched.</span> You have multiple Q-matrix frameworks loaded — consider re-checking Q-matrix agreement or re-running CDM for this dataset.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onWizardGoToCompareQ}
              className="rounded border border-amber bg-panel px-2.5 py-1 font-medium text-amber hover:bg-amber hover:text-white"
            >
              Compare Q-matrices
            </button>
            <button type="button" onClick={onDismissRawReconsider} className="px-2 py-1 text-ink-soft hover:text-ink">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {showFrameworkWizard && frameworkCandidates.length > 1 && (
        <div className="rounded border border-accent/40 bg-accent-soft/60 p-4 text-xs text-ink">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-ink">
                  {frameworkCandidates.length} Q-matrix frameworks detected
                </div>
                <p className="mt-0.5 text-ink-soft">
                  You can inspect disagreements and resolve them in CDM Analysis, or continue immediately with the first framework as default.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onWizardGoToCompareQ}
                className="rounded border border-accent bg-panel px-3 py-1.5 font-semibold text-accent hover:bg-accent hover:text-white"
              >
                Compare Q-matrices
              </button>
              <button
                type="button"
                onClick={onWizardUseDefaults}
                className="rounded bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-hover"
              >
                Go with defaults
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFilesSelected(e.dataTransfer.files);
          }
        }}
        className={`rounded border-2 border-dashed p-8 text-center transition-colors ${
          dragging ? 'border-accent bg-accent-soft/50' : 'border-hairline bg-panel hover:border-accent/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <Upload className="mx-auto h-7 w-7 text-accent" aria-hidden="true" />
        <h2 className="mt-3 font-serif text-lg font-medium text-ink">Drop CSV or Excel files here</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Files named with “raw data” or “framework” are classified automatically. All processing runs locally in your browser.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Choose files
          </button>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="rounded border border-hairline bg-canvas px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Try with sample Brahmagupta data
          </button>
        </div>
        {uploadError && (
          <div className="mx-auto mt-4 flex max-w-lg items-center justify-center gap-2 rounded border border-rust/30 bg-rust-soft p-2.5 text-xs text-rust">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Pending Excel sheets */}
      {pendingXlsxSheets.length > 0 && (
        <section className="rounded border border-hairline bg-panel p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
            <FileSpreadsheet className="h-4 w-4 text-accent" aria-hidden="true" />
            Confirm Excel sheet roles
          </div>
          <div className="space-y-2">
            {pendingXlsxSheets.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-hairline bg-canvas px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-medium text-ink">{s.label}</div>
                  <div className="text-ink-soft">
                    {s.rows.length} rows
                    {s.suggestedRole ? ` · Suggested: ${s.suggestedRole}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onConfirmXlsxSheet(s.id, 'raw')}
                    className="rounded border border-accent bg-panel px-2.5 py-1 font-medium text-accent hover:bg-accent hover:text-white"
                  >
                    Raw data
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmXlsxSheet(s.id, 'framework')}
                    className="rounded border border-slate-blue bg-panel px-2.5 py-1 font-medium text-slate-blue hover:bg-slate-blue hover:text-white"
                  >
                    Framework
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmXlsxSheet(s.id, 'skip')}
                    className="rounded px-2 py-1 text-ink-soft hover:bg-panel-subtle hover:text-ink"
                  >
                    Skip
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending unassigned CSV files */}
      {pendingUnassigned.length > 0 && (
        <section className="rounded border border-hairline bg-panel p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
            <AlertCircle className="h-4 w-4 text-amber" aria-hidden="true" />
            Assign roles for unrecognized files
          </div>
          <div className="space-y-2">
            {pendingUnassigned.map((f) => (
              <div
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-hairline bg-canvas px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-medium text-ink">{f.label}</div>
                  <div className="text-ink-soft">{f.rows.length} rows</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAssignUnassigned(f.id, 'raw')}
                    className="rounded border border-accent bg-panel px-2.5 py-1 font-medium text-accent hover:bg-accent hover:text-white"
                  >
                    Raw data
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssignUnassigned(f.id, 'framework')}
                    className="rounded border border-slate-blue bg-panel px-2.5 py-1 font-medium text-slate-blue hover:bg-slate-blue hover:text-white"
                  >
                    Framework
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssignUnassigned(f.id, 'skip')}
                    className="rounded px-2 py-1 text-ink-soft hover:bg-panel-subtle hover:text-ink"
                  >
                    Skip
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Loaded library */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded border border-hairline bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Database className="h-4 w-4 text-accent" aria-hidden="true" />
              Raw score datasets
            </div>
            <span className="font-mono text-xs text-ink-soft tabular-nums">{rawFiles.length} loaded</span>
          </div>
          {rawFiles.length === 0 ? (
            <p className="text-xs text-ink-soft">No raw score files loaded yet.</p>
          ) : (
            <div className="space-y-2">
              {rawFiles.map((f) => {
                const active = activeRawId === f.id;
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
                      active ? 'border-accent bg-accent-soft/50' : 'border-hairline bg-canvas'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectActiveRaw(f.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-medium text-ink">{f.label}</div>
                      <div className="text-ink-soft">
                        {Math.max(0, f.rows.length - 1)} student rows · {f.rows[0]?.length ?? 0} cols
                        {active ? ' · Active' : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveLibraryItem(f.id)}
                      aria-label={`Remove ${f.label}`}
                      className="rounded p-1 text-ink-soft hover:bg-panel hover:text-rust"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded border border-hairline bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Layers className="h-4 w-4 text-slate-blue" aria-hidden="true" />
              Q-matrix frameworks
            </div>
            <span className="font-mono text-xs text-ink-soft tabular-nums">{fwFiles.length} loaded</span>
          </div>
          {usingResolvedQ && (
            <div className="mb-2 rounded border border-accent/40 bg-accent-soft/50 px-3 py-2 text-xs text-ink">
              Active Q-matrix: <span className="font-semibold">{usingResolvedQ}</span>
            </div>
          )}
          {fwFiles.length === 0 ? (
            <p className="text-xs text-ink-soft">No framework files loaded yet.</p>
          ) : (
            <div className="space-y-2">
              {fwFiles.map((f) => {
                const active = activeFrameworkId === f.id && !usingResolvedQ;
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
                      active ? 'border-slate-blue bg-slate-blue-soft/60' : 'border-hairline bg-canvas'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectActiveFramework(f.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-medium text-ink">{f.label}</div>
                      <div className="text-ink-soft">
                        {Math.max(0, f.rows.length - 1)} question rows
                        {active ? ' · Active' : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveLibraryItem(f.id)}
                      aria-label={`Remove ${f.label}`}
                      className="rounded p-1 text-ink-soft hover:bg-panel hover:text-rust"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
