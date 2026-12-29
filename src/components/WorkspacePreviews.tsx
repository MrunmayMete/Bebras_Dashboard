import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import {
  DEFAULT_THRESHOLDS,
  ROLE_DEFS,
  SKILLS,
  TIER_ORDER,
  type CdmResult,
  type FrameworkData,
  type MatchedQuestion,
  type RoleColumns,
  type RoleKey,
  type SkillName,
  type WorkspaceTabId,
} from '../lib/types';
import { computeStudentTotalPercent } from '../lib/parser';
import { computeQuestionDiscrimination } from '../lib/recommendations';
import { buildCdmExportMetadata, type CdmValidationResult } from '../lib/cdmProvenance';
import { computeStudentSupportAnalysis } from '../lib/skillInsights';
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
  benchmark?: number;
  masterySource: 'scoring' | 'cdm';
  cdmResult: CdmResult | null;
  cdmValidation: CdmValidationResult;
  onNavigate: (tab: WorkspaceTabId) => void;
}

export function StudentsPreview({
  students,
  roleCols,
  skillMatrix,
  identifiedQuestions,
  masteryThreshold,
  benchmark = DEFAULT_THRESHOLDS.benchmark,
  masterySource,
  cdmResult,
  cdmValidation,
  onNavigate,
}: StudentsPreviewProps) {
  const showingCdm = masterySource === 'cdm' && cdmValidation.isValid;
  const cdmBlocked = masterySource === 'cdm' && !cdmValidation.isValid;
  const effectiveSource: 'scoring' | 'cdm' = showingCdm ? 'cdm' : 'scoring';

  const [viewFilter, setViewFilter] = useState<'all' | 'anyLow' | 'flagged'>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | SkillName>('all');

  const analysis = useMemo(() => {
    const totalPcts = students.map((row) => computeStudentTotalPercent(row, identifiedQuestions));
    return computeStudentSupportAnalysis(
      students,
      roleCols,
      skillMatrix,
      totalPcts,
      masteryThreshold,
      benchmark,
      effectiveSource,
    );
  }, [students, roleCols, skillMatrix, identifiedQuestions, masteryThreshold, benchmark, effectiveSource]);

  const filteredStudents = useMemo(() => {
    return analysis.allRows
      .filter((s) => {
        if (viewFilter === 'anyLow' && s.lowSkills.length === 0) return false;
        if (viewFilter === 'flagged' && s.flaggedReason === 'Not flagged') return false;
        if (skillFilter !== 'all' && !s.lowSkills.some((l) => l.skill === skillFilter)) return false;
        return true;
      })
      .sort((a, b) => (a.overallSkillMean ?? 101) - (b.overallSkillMean ?? 101));
  }, [analysis.allRows, viewFilter, skillFilter]);

  const studentRows = useMemo(
    () =>
      filteredStudents.map((s) => [
        s.username,
        s.school,
        s.overallSkillMean !== null ? `${s.overallSkillMean.toFixed(1)}%` : '—',
        s.observedCount > 0 ? `${s.metSkillsCount}/${s.observedCount}` : '—',
        s.lowSkills.length > 0
          ? s.lowSkills.map((l) => `${l.skill} (${l.value.toFixed(1)}%)`).join(', ')
          : 'None',
        s.missingSkills.length > 0 ? s.missingSkills.join(', ') : '—',
        s.flaggedReason === 'Not flagged' ? 'Meeting cutoff' : s.flaggedReason,
      ]),
    [filteredStudents],
  );

  const sortedGroupSummary = useMemo(
    () => [...analysis.groupSummary].sort((a, b) => (b.belowPct ?? -1) - (a.belowPct ?? -1)),
    [analysis.groupSummary],
  );

  const studentsWithAnyLow = useMemo(
    () => analysis.allRows.filter((s) => s.lowSkills.length > 0).length,
    [analysis.allRows],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Per-Student Mastery</h1>
          <p className="mt-1 text-sm text-ink-soft">
            See exactly which skills each student falls below the {masteryThreshold}% mastery cutoff in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cdm')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
        >
          {cdmResult ? 'Open CDM Model Studio' : 'Run CDM for posterior probabilities'}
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
          {cdmBlocked && (
            <div className="rounded border border-amber/40 bg-amber-soft/30 px-4 py-3 text-xs text-ink">
              <span className="font-semibold">{cdmValidation.summary}.</span>{' '}
              Showing observed scoring percentages instead of DINA posterior probabilities. {cdmValidation.detail}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Active cohort</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{students.length}</div>
              <div className="mt-0.5 text-xs text-ink-soft">Students matching current filters</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Any skill &lt;{masteryThreshold}%</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rust">{studentsWithAnyLow}</div>
              <div className="mt-0.5 text-xs text-ink-soft">
                {students.length > 0 ? `${((studentsWithAnyLow / students.length) * 100).toFixed(1)}% of active cohort` : '—'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Support flagged</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{analysis.roster.length}</div>
              <div className="mt-0.5 text-xs text-ink-soft">Mean &lt;{benchmark}% or ≥2 low skills</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Active construct</div>
              <div className="mt-1 font-serif text-lg font-medium text-ink">
                {showingCdm ? 'DINA posterior %' : 'Observed scoring %'}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">
                Mastery cutoff: {masteryThreshold}%
                {cdmBlocked ? ' · CDM unavailable' : ''}
              </div>
            </div>
          </div>

          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">
                Skills most commonly below {masteryThreshold}% (ranked)
              </h2>
              <span className="text-[11px] text-ink-soft">Source: {analysis.sourceLabel}</span>
            </div>
            <DataTable
              compact
              headers={['Skill', 'Below cutoff', 'Observed', 'Missing', '% Below']}
              rows={sortedGroupSummary.map((g) => [
                g.skill,
                g.belowCount,
                g.observedCount,
                g.missingCount,
                g.belowPct !== null ? `${g.belowPct.toFixed(1)}%` : '—',
              ])}
              filename="cohort_weak_skills_summary.csv"
            />
          </section>

          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-medium text-ink">
                  Student-by-student weak skills ({filteredStudents.length} of {students.length})
                </h2>
                <p className="text-[11px] text-ink-soft">
                  Lists every observed skill scoring below the {masteryThreshold}% mastery cutoff (lowest first). Missing skills are listed separately.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex rounded border border-hairline bg-canvas">
                  <button
                    type="button"
                    onClick={() => setViewFilter('all')}
                    aria-pressed={viewFilter === 'all'}
                    className={`px-2.5 py-1 font-medium ${viewFilter === 'all' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
                  >
                    All ({analysis.allRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewFilter('anyLow')}
                    aria-pressed={viewFilter === 'anyLow'}
                    className={`px-2.5 py-1 font-medium ${viewFilter === 'anyLow' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
                  >
                    Any weak skill ({studentsWithAnyLow})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewFilter('flagged')}
                    aria-pressed={viewFilter === 'flagged'}
                    className={`px-2.5 py-1 font-medium ${viewFilter === 'flagged' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
                  >
                    Support flagged ({analysis.roster.length})
                  </button>
                </div>
                <select
                  aria-label="Filter students weak in a specific skill"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value as 'all' | SkillName)}
                  className="rounded border border-hairline bg-canvas px-2 py-1 text-ink"
                >
                  <option value="all">Weak in: any skill</option>
                  {SKILLS.map((skill) => (
                    <option key={skill} value={skill}>
                      Weak in: {skill}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <DataTable
              headers={[
                'Student',
                'School',
                'Skill Avg %',
                `Skills ≥${masteryThreshold}%`,
                `Weak / low skills (<${masteryThreshold}%)`,
                'Missing skills',
                'Status',
              ]}
              rows={studentRows}
              filename="per_student_weak_skills.csv"
            />
          </section>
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
    const totalMappings = skillRows.reduce((sum, r) => sum + r.total, 0);
    const hasUntiered = skillRows.some((r) => r.Untiered > 0);
    const multiSkillCount = identifiedQuestions.filter(
      (q) => q.vector.reduce((sum, v) => sum + (v === 1 ? 1 : 0), 0) >= 2,
    ).length;
    const absentCount = skillRows.filter((r) => r.total === 0).length;
    return { skillRows, multiSkillCount, absentCount, totalMappings, hasUntiered };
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
              <div className="mt-0.5 text-xs text-ink-soft">
                Unique items ({summary.totalMappings} total skill mappings)
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">Multi-skill items</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.multiSkillCount}
              </div>
              <div className="mt-0.5 text-xs text-ink-soft">Counted once per mapped skill below</div>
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
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">Skill mappings by difficulty tier</h2>
              <span className="text-xs text-ink-soft">
                Multi-skill items appear in each applicable skill row
              </span>
            </div>
            <DataTable
              compact
              headers={
                summary.hasUntiered
                  ? ['Skill', ...TIER_ORDER, 'Untiered', 'Skill mappings']
                  : ['Skill', ...TIER_ORDER, 'Skill mappings']
              }
              rows={summary.skillRows.map((r) =>
                summary.hasUntiered
                  ? [r.skill, r.Easy, r.Medium, r.Hard, r.Untiered, r.total]
                  : [r.skill, r.Easy, r.Medium, r.Hard, r.total],
              )}
              filename="test_blueprint_counts.csv"
            />
          </section>

          <p className="text-xs text-ink-soft">
            This preview separates unique matched questions from total skill mappings without computing a composite quality score. Coverage-versus-balance heatmaps, unmapped question audits, and the full Assessment Coverage &amp; Evidence Map are deferred to Phase 5.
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
  cdmValidation: CdmValidationResult;
  onNavigate: (tab: WorkspaceTabId) => void;
}

export function ItemQualityPreview({
  students,
  identifiedQuestions,
  cdmResult,
  cdmValidation,
  onNavigate,
}: ItemQualityPreviewProps) {
  const showCdmParams = cdmValidation.isValid && cdmResult !== null;

  const statusBadge =
    cdmValidation.status === 'current'
      ? 'DINA · Current'
      : cdmValidation.status === 'stale'
        ? 'DINA · Stale'
        : cdmValidation.status === 'unavailable'
          ? 'DINA · Unverified'
          : 'Classical only';

  const rows = useMemo(() => {
    const classical = computeQuestionDiscrimination(students, identifiedQuestions);
    const cdmByCol = new Map<number, { s: number; g: number; idi: number }>();
    if (showCdmParams && cdmResult) {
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
  }, [students, identifiedQuestions, cdmResult, showCdmParams]);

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
          {cdmValidation.status === 'none' && (
            <div className="rounded border border-hairline bg-panel-subtle/60 px-4 py-3 text-xs text-ink-soft">
              Classical discrimination is shown immediately from the active cohort (n = {students.length}). Run the DINA model in{' '}
              <button type="button" onClick={() => onNavigate('cdm')} className="font-medium text-accent underline">
                CDM Model Studio
              </button>{' '}
              to populate slip (<em>s</em>), guess (<em>g</em>), and IDI columns.
            </div>
          )}

          {(cdmValidation.status === 'stale' || cdmValidation.status === 'unavailable') && (
            <div className="rounded border border-amber/40 bg-amber-soft/30 px-4 py-3 text-xs text-ink">
              <div className="font-semibold">{cdmValidation.summary} — DINA parameters hidden</div>
              <p className="mt-0.5 text-ink-soft">
                {cdmValidation.detail} DINA columns (<em>s</em>, <em>g</em>, IDI) are cleared to <span className="font-mono">—</span> until re-estimated against the current dataset, Q-matrix, cohort, filters, and binarization rule.
              </p>
              {cdmResult?.provenance && (
                <p className="mt-1 font-mono text-[11px] text-ink-soft">
                  Previous fit: {cdmResult.provenance.datasetLabel || 'dataset'} · {cdmResult.provenance.qMatrixLabel || 'Q-matrix'} · n = {cdmResult.provenance.cohortSize} · {cdmResult.provenance.rule}
                </p>
              )}
              <button
                type="button"
                onClick={() => onNavigate('cdm')}
                className="mt-2 font-medium text-accent underline"
              >
                Open CDM Model Studio to re-run
              </button>
            </div>
          )}

          <section className="rounded border border-hairline bg-panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">
                Independent item diagnostics ({identifiedQuestions.length} items · n = {students.length})
              </h2>
              <span
                className={`font-mono text-[11px] uppercase tracking-wider ${
                  cdmValidation.status === 'current'
                    ? 'text-accent'
                    : cdmValidation.status === 'stale' || cdmValidation.status === 'unavailable'
                      ? 'text-amber'
                      : 'text-ink-soft'
                }`}
              >
                {statusBadge}
              </span>
            </div>
            <DataTable
              compact
              headers={['Question', 'Tier', 'Mean %', 'Classical disc.', 'DINA s', 'DINA g', 'DINA IDI']}
              rows={rows}
              filename="item_quality_diagnostics.csv"
              exportMetadata={buildCdmExportMetadata(cdmValidation, showCdmParams ? cdmResult?.provenance : undefined)}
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
