import { useMemo } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import {
  ROLE_DEFS,
  SKILLS,
  TIER_ORDER,
  type CdmResult,
  type FrameworkData,
  type MatchedQuestion,
  type RoleColumns,
  type RoleKey,
  type WorkspaceTabId,
} from '../lib/types';
import { computeStudentTotalPercent, schoolLabel } from '../lib/parser';
import { computeQuestionDiscrimination } from '../lib/recommendations';
import { DataTable } from './DataTable';

function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded border border-hairline bg-panel p-8 text-center">
      <h2 className="font-serif text-xl font-medium text-ink">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-soft">{message}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center gap-1.5 rounded bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
      >
        {actionLabel}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

interface ConfigWorkspaceProps {
  rawHeader: string[];
  roleCols: RoleColumns;
  colOverrides: Partial<Record<RoleKey, number>>;
  onChangeColOverride: (key: RoleKey, col: number) => void;
  onResetColOverrides: () => void;
  framework: FrameworkData | null;
  questionOverrides: Record<number, number>;
  onChangeQuestionOverride: (fwIdx: number, col: number) => void;
  onResetQuestionOverrides: () => void;
  onNavigate: (tab: WorkspaceTabId) => void;
}

export function ConfigWorkspace({
  rawHeader,
  roleCols,
  colOverrides,
  onChangeColOverride,
  onResetColOverrides,
  framework,
  questionOverrides,
  onChangeQuestionOverride,
  onResetQuestionOverrides,
  onNavigate,
}: ConfigWorkspaceProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Configuration</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Verify detected column roles and question matches for the active dataset.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('log')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
        >
          View parsing logs
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {rawHeader.length === 0 ? (
        <EmptyState
          title="No dataset loaded"
          message="Upload a raw score file and a Q-matrix framework—or load sample data—to configure column mappings."
          actionLabel="Go to Data Upload"
          onAction={() => onNavigate('upload')}
        />
      ) : (
        <>
          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">Column role mapping</h2>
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
                        {h || `(col ${i + 1})`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>

          {framework && framework.questionNames.length > 0 && (
            <section className="rounded border border-hairline bg-panel p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-medium text-ink">Question match overrides</h2>
                {Object.keys(questionOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={onResetQuestionOverrides}
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset question overrides
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {framework.questionNames.map((qName, idx) => (
                  <label key={`${qName}-${idx}`} className="flex items-center gap-2 text-xs">
                    <span className="w-36 shrink-0 truncate font-medium text-ink" title={qName}>
                      {qName}
                    </span>
                    <select
                      value={questionOverrides[idx] ?? -1}
                      onChange={(e) => onChangeQuestionOverride(idx, Number(e.target.value))}
                      className="min-w-0 flex-1 rounded border border-hairline bg-canvas px-2 py-1 text-ink"
                    >
                      <option value={-1}>Auto-match</option>
                      {rawHeader.map((h, colIdx) => (
                        <option key={`${h}-${colIdx}`} value={colIdx}>
                          {h || `(col ${colIdx + 1})`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

interface StudentsPreviewProps {
  students: string[][];
  roleCols: RoleColumns;
  skillMatrix: (number | null)[][];
  identifiedQuestions: MatchedQuestion[];
  masteryThreshold: number;
  masterySource: 'scoring' | 'cdm';
  hasCdm: boolean;
  onNavigate: (tab: WorkspaceTabId) => void;
}

export function StudentsPreview({
  students,
  roleCols,
  skillMatrix,
  identifiedQuestions,
  masteryThreshold,
  masterySource,
  hasCdm,
  onNavigate,
}: StudentsPreviewProps) {
  const previewRows = useMemo(() => {
    return students.slice(0, 12).map((row, idx) => {
      const uname =
        roleCols.username >= 0 ? String(row[roleCols.username] ?? '').trim() || `Student ${idx + 1}` : `Student ${idx + 1}`;
      const school = schoolLabel(row, roleCols.school);
      const totalPct = computeStudentTotalPercent(row, identifiedQuestions);
      const scores = skillMatrix[idx] ?? [];
      const observedCount = scores.filter((v) => v !== null).length;
      const masteredCount = scores.filter((v) => v !== null && v >= masteryThreshold).length;
      const missingItems = identifiedQuestions.filter((q) => {
        const s = String(row[q.colIndex] ?? '').trim();
        return s === '' || Number.isNaN(parseFloat(s));
      }).length;
      return [
        uname,
        school,
        totalPct !== null ? `${totalPct.toFixed(1)}%` : '—',
        observedCount > 0 ? `${masteredCount}/${observedCount}` : '—',
        missingItems,
      ];
    });
  }, [students, roleCols, skillMatrix, identifiedQuestions, masteryThreshold]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Per-Student Mastery</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Preview individual student performance and mastery counts from the active cohort.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cdm')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
        >
          {hasCdm ? 'Open CDM Model Studio' : 'Run CDM for posterior probabilities'}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="No students in the active view"
          message="Load a dataset or adjust your active filters to preview student-level mastery."
          actionLabel="Go to Data Upload"
          onAction={() => onNavigate('upload')}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Active cohort</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{students.length}</div>
              <div className="mt-0.5 text-xs text-ink-soft">Students matching current filters</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Active construct</div>
              <div className="mt-1 font-serif text-xl font-medium text-ink">
                {masterySource === 'cdm' && hasCdm ? 'DINA posterior %' : 'Observed scoring %'}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Mastery cutoff: {masteryThreshold}%</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Matched items</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {identifiedQuestions.length}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Scoring &amp; CDM remain distinct constructs</div>
            </div>
          </div>

          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">
                Cohort preview (first {Math.min(12, students.length)} of {students.length} students)
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('cohort')}
                className="text-xs font-medium text-accent hover:underline"
              >
                Open support roster in Cohort Overview
              </button>
            </div>
            <DataTable
              compact
              headers={['Student', 'School', 'Overall %', 'Skills ≥ cutoff', 'Missing items']}
              rows={previewRows}
              filename="student_mastery_preview.csv"
            />
          </section>

          <p className="text-xs text-ink-soft">
            Phase 4 expands this view into the full searchable explorer with a 6-section Student Detail Drawer comparing observed scoring percentages and DINA posterior mastery probabilities side by side.
          </p>
        </>
      )}
    </div>
  );
}

interface BlueprintPreviewProps {
  identifiedQuestions: MatchedQuestion[];
  onNavigate: (tab: WorkspaceTabId) => void;
  onOpenCompareQ: () => void;
}

export function BlueprintPreview({ identifiedQuestions, onNavigate, onOpenCompareQ }: BlueprintPreviewProps) {
  const summary = useMemo(() => {
    const skillRows = SKILLS.map((skill, k) => {
      const counts = { Easy: 0, Medium: 0, Hard: 0, Untiered: 0 };
      identifiedQuestions.forEach((q) => {
        if (q.vector[k] === 1) {
          if (q.tier) counts[q.tier]++;
          else counts.Untiered++;
        }
      });
      const total = counts.Easy + counts.Medium + counts.Hard + counts.Untiered;
      return { skill, ...counts, total };
    });
    const multiSkillCount = identifiedQuestions.filter(
      (q) => q.vector.reduce((sum, v) => sum + (v === 1 ? 1 : 0), 0) >= 2,
    ).length;
    const absentCount = skillRows.filter((r) => r.total === 0).length;
    return { skillRows, multiSkillCount, absentCount };
  }, [identifiedQuestions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Test Blueprint &amp; Skills</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Check how questions map across the eight skills and difficulty tiers.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCompareQ}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
        >
          Compare Q-matrices
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {identifiedQuestions.length === 0 ? (
        <EmptyState
          title="No matched questions yet"
          message="Load both a raw score file and a Q-matrix framework to inspect test blueprint coverage."
          actionLabel="Go to Data Upload"
          onAction={() => onNavigate('upload')}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Matched questions</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {identifiedQuestions.length}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Items linked to Q-matrix skills</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Multi-skill items</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.multiSkillCount}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Questions mapped to 2+ skills</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Uncovered skills</div>
              <div
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  summary.absentCount > 0 ? 'text-rust' : 'text-accent'
                }`}
              >
                {summary.absentCount}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Skills with 0 mapped items</div>
            </div>
          </div>

          <section className="rounded border border-hairline bg-panel p-5">
            <h2 className="mb-3 font-serif text-lg font-medium text-ink">Item counts by skill &amp; difficulty tier</h2>
            <DataTable
              compact
              headers={['Skill', ...TIER_ORDER, 'Total mappings']}
              rows={summary.skillRows.map((r) => [r.skill, r.Easy, r.Medium, r.Hard, r.total])}
              filename="test_blueprint_counts.csv"
            />
          </section>

          <p className="text-xs text-ink-soft">
            Phase 5 adds the coverage-versus-balance heatmap, unmapped question audit, and the Assessment Coverage &amp; Evidence Map connecting skills straight to item metrics.
          </p>
        </>
      )}
    </div>
  );
}

interface ItemQualityPreviewProps {
  students: string[][];
  identifiedQuestions: MatchedQuestion[];
  cdmResult: CdmResult | null;
  currentFilterSnap: string;
  onNavigate: (tab: WorkspaceTabId) => void;
}

export function ItemQualityPreview({
  students,
  identifiedQuestions,
  cdmResult,
  currentFilterSnap,
  onNavigate,
}: ItemQualityPreviewProps) {
  const isCdmStale = Boolean(cdmResult && cdmResult.filterSnapshot !== currentFilterSnap);

  const rows = useMemo(() => {
    const classical = computeQuestionDiscrimination(students, identifiedQuestions);
    const cdmByCol = new Map<number, { s: number; g: number; idi: number }>();
    if (cdmResult) {
      cdmResult.itemsUsed.forEach((item, idx) => {
        const s = cdmResult.s[idx];
        const g = cdmResult.g[idx];
        if (s !== undefined && g !== undefined) {
          cdmByCol.set(item.colIndex, { s, g, idi: 1 - s - g });
        }
      });
    }
    return classical.map((c) => {
      const dina = cdmByCol.get(c.q.colIndex);
      return [
        c.q.name,
        c.q.tier ?? '—',
        c.meanPct !== null ? `${c.meanPct.toFixed(1)}%` : '—',
        c.discrim !== null ? `${c.discrim.toFixed(1)} pp` : '—',
        dina ? dina.s.toFixed(3) : '—',
        dina ? dina.g.toFixed(3) : '—',
        dina ? dina.idi.toFixed(3) : '—',
      ];
    });
  }, [students, identifiedQuestions, cdmResult]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Item Quality</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Review classical discrimination alongside CDM item parameters without combining them.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cdm')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
        >
          {cdmResult ? 'Open CDM Model Studio' : 'Run DINA model'}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {identifiedQuestions.length === 0 || students.length === 0 ? (
        <EmptyState
          title="No items ready for review"
          message="Load raw student responses and a Q-matrix framework to inspect classical and model-based item metrics."
          actionLabel="Go to Data Upload"
          onAction={() => onNavigate('upload')}
        />
      ) : (
        <>
          {!cdmResult && (
            <div className="rounded border border-hairline bg-panel-subtle/60 px-4 py-3 text-xs text-ink-soft">
              Classical discrimination is shown immediately from the active cohort (n = {students.length}). Run the DINA model in{' '}
              <button type="button" onClick={() => onNavigate('cdm')} className="font-medium text-accent underline">
                CDM Model Studio
              </button>{' '}
              to populate slip (<em>s</em>), guess (<em>g</em>), and IDI columns.
            </div>
          )}

          {isCdmStale && (
            <div className="rounded border border-amber/40 bg-amber-soft/30 px-4 py-3 text-xs text-ink">
              CDM columns (<em>s</em>, <em>g</em>, IDI) were fitted on a different filter snapshot ({cdmResult?.filterSnapshot || 'unfiltered'}). Re-run in CDM Model Studio before comparing with the current cohort.
            </div>
          )}

          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">
                Independent item diagnostics ({identifiedQuestions.length} items · n = {students.length})
              </h2>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                {cdmResult ? `DINA · ${isCdmStale ? 'Stale' : 'Current'}` : 'Classical only'}
              </span>
            </div>
            <DataTable
              compact
              headers={['Question', 'Tier', 'Mean %', 'Classical disc.', 'DINA s', 'DINA g', 'DINA IDI']}
              rows={rows}
              filename="item_quality_diagnostics.csv"
            />
          </section>

          <p className="text-xs text-ink-soft">
            Classical discrimination (top 27% − bottom 27% median score) and DINA IDI (1 − s − g) reflect different measurement constructs and are never merged into a single score. Full flagging and disagreement diagnostics arrive in Phase 6 after the CDM Methodology Specification.
          </p>
        </>
      )}
    </div>
  );
}
