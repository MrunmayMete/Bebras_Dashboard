import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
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
  onFilesSelected: (files: FileList, targetRole?: 'raw' | 'framework') => void;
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

interface BucketProps {
  role: 'raw' | 'framework';
  title: string;
  dropLabel: string;
  buttonLabel: string;
  emptyLabel: string;
  files: CsvLibraryEntry[];
  activeId: number | null;
  resolvedLabel?: string | null;
  accent: 'accent' | 'slate';
  icon: React.ComponentType<{ className?: string }>;
  onFilesSelected: (files: FileList, role: 'raw' | 'framework') => void;
  onSelectActive: (id: number) => void;
  onRemove: (id: number) => void;
}

function UploadBucket({
  role,
  title,
  dropLabel,
  buttonLabel,
  emptyLabel,
  files,
  activeId,
  resolvedLabel,
  accent,
  icon: Icon,
  onFilesSelected,
  onSelectActive,
  onRemove,
}: BucketProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const isSlate = accent === 'slate';
  const dragClass = isSlate ? 'border-slate-blue bg-slate-blue-soft/40' : 'border-accent bg-accent-soft/50';
  const hoverClass = isSlate ? 'hover:border-slate-blue/60' : 'hover:border-accent/60';
  const iconColor = isSlate ? 'text-slate-blue' : 'text-accent';
  const btnClass = isSlate
    ? 'bg-slate-blue text-white hover:opacity-90'
    : 'bg-accent text-white hover:bg-accent-hover';
  const activeItemClass = isSlate
    ? 'border-slate-blue bg-slate-blue-soft/60'
    : 'border-accent bg-accent-soft/50';

  return (
    <section
      className="flex flex-col rounded border border-hairline bg-panel p-5"
      aria-label={title}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-base font-serif font-medium text-ink">
          <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
          <h2>{title}</h2>
        </div>
        <span className="font-mono text-xs text-ink-soft tabular-nums">{files.length} loaded</span>
      </div>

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
            onFilesSelected(e.dataTransfer.files, role);
          }
        }}
        className={`flex min-h-[180px] flex-col items-center justify-center rounded border-2 border-dashed px-5 py-7 text-center transition-colors ${
          dragging ? dragClass : `border-hairline bg-canvas ${hoverClass}`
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
              onFilesSelected(e.target.files, role);
              e.target.value = '';
            }
          }}
        />
        <Upload className={`h-6 w-6 ${iconColor}`} aria-hidden="true" />
        <p className="mt-2.5 text-sm font-medium text-ink">{dropLabel}</p>
        <p className="mt-0.5 text-xs text-ink-soft">CSV or Excel</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`mt-4 rounded px-4 py-2 text-xs font-semibold transition-colors ${btnClass}`}
        >
          {buttonLabel}
        </button>
      </div>

      {resolvedLabel && (
        <div className="mt-3 rounded border border-accent/40 bg-accent-soft/50 px-3 py-2 text-xs text-ink">
          Active Q-matrix: <span className="font-semibold">{resolvedLabel}</span>
        </div>
      )}

      <div className="mt-4 flex-1">
        {files.length === 0 ? (
          <p className="text-xs text-ink-soft">{emptyLabel}</p>
        ) : (
          <div className="space-y-2">
            {files.map((f) => {
              const active = activeId === f.id && !resolvedLabel;
              const meta =
                role === 'raw'
                  ? `${Math.max(0, f.rows.length - 1)} rows · ${f.rows[0]?.length ?? 0} cols`
                  : `${Math.max(0, f.rows.length - 1)} questions`;
              return (
                <div
                  key={f.id}
                  className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
                    active ? activeItemClass : 'border-hairline bg-canvas'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectActive(f.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate font-medium text-ink">{f.label}</div>
                    <div className="text-ink-soft">
                      {meta}
                      {active ? ' · Active' : ''}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(f.id)}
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
      </div>
    </section>
  );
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
  const rawFiles = library.filter((f) => f.role === 'raw');
  const fwFiles = library.filter((f) => f.role === 'framework');
  const ready = activeRawId !== null && (activeFrameworkId !== null || usingResolvedQ !== null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Data Upload</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Drop or upload your raw dataset and Q-matrix framework below, or use sample data.
          </p>
        </div>
        {ready && (
          <button
            type="button"
            onClick={onOpenDashboard}
            className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Open Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {uploadError && (
        <div className="flex items-center gap-2 rounded border border-rust/30 bg-rust-soft p-3 text-xs text-rust">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      {showRawReconsiderBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-amber/40 bg-amber-soft p-4 text-xs text-ink">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
            <div>
              <span className="font-semibold">Raw dataset switched.</span> Re-check Q-matrix agreement or re-run CDM if needed.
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
                  Compare disagreements in CDM Analysis or continue with the first file.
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

      {/* Two dedicated upload buckets */}
      <div className="grid gap-5 lg:grid-cols-2">
        <UploadBucket
          role="raw"
          title="Raw dataset"
          dropLabel="Drop raw score files here"
          buttonLabel="Upload raw dataset"
          emptyLabel="No raw dataset uploaded yet."
          files={rawFiles}
          activeId={activeRawId}
          accent="accent"
          icon={Database}
          onFilesSelected={onFilesSelected}
          onSelectActive={onSelectActiveRaw}
          onRemove={onRemoveLibraryItem}
        />

        <UploadBucket
          role="framework"
          title="Q-matrix framework"
          dropLabel="Drop Q-matrix files here"
          buttonLabel="Upload Q-matrix"
          emptyLabel="No Q-matrix framework uploaded yet."
          files={fwFiles}
          activeId={activeFrameworkId}
          resolvedLabel={usingResolvedQ}
          accent="slate"
          icon={Layers}
          onFilesSelected={onFilesSelected}
          onSelectActive={onSelectActiveFramework}
          onRemove={onRemoveLibraryItem}
        />
      </div>

      {/* Pending multi-sheet Excel confirmation */}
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

      {/* Pending unassigned files (if any) */}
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

      {/* Single sample data action to proceed straight to the dashboard */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-hairline bg-panel px-5 py-4">
        <span className="text-xs text-ink-soft">No files ready yet?</span>
        <button
          type="button"
          onClick={onLoadSampleData}
          className="inline-flex items-center gap-2 rounded border border-hairline bg-canvas px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
        >
          <FlaskConical className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Load sample data &amp; open dashboard
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
