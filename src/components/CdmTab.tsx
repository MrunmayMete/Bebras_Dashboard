import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Play } from 'lucide-react';
import {
  SKILLS,
  type CdmBinarizeRule,
  type CdmResult,
  type CompareQInfo,
  type FrameworkCandidate,
  type GeneratedInsight,
  type MatchedQuestion,
  type ResolvedQMatrix,
  type SectionInsightData,
} from '../lib/types';
import {
  cdmBuildAgreementGrid,
  cdmBuildBinaryMatrix,
  cdmBuildStudentExportRows,
  cdmFitDINA,
  cdmMarginalMastery,
  cdmResolveByMajorityVote,
  cdmResolveDisputedByResponseData,
} from '../lib/cdm';
import {
  buildCdmExportMetadata,
  buildCdmProvenance,
  canGenerateCdmInsight,
  prepareCdmStudentExport,
  type CdmContextSignatures,
  type CdmValidationResult,
} from '../lib/cdmProvenance';
import { mean } from '../lib/stats';
import { triggerCsvDownload } from '../lib/parser';
import { DataTable } from './DataTable';
import { SimpleBarChartSvg } from './Charts';
import { AiInsightBlock } from './AiInsightBlock';

interface CdmTabProps {
  rawHeader: string[];
  students: string[][];
  identifiedQuestions: MatchedQuestion[];
  usernameCol: number;
  frameworkCandidates: FrameworkCandidate[];
  rule: CdmBinarizeRule;
  onChangeRule: (rule: CdmBinarizeRule) => void;
  masteryThreshold: number;
  cdmContext: CdmContextSignatures;
  cdmValidation: CdmValidationResult;
  cdmResult: CdmResult | null;
  onSaveCdmResult: (res: CdmResult) => void;
  compareQInfo: CompareQInfo | null;
  onSaveCompareQInfo: (info: CompareQInfo) => void;
  onApplyResolvedQ: (q: ResolvedQMatrix) => void;
  insights: Record<string, GeneratedInsight>;
  onSaveInsight: (key: string, insight: GeneratedInsight) => void;
  initialSubView?: 'dina' | 'compareq';
}

export function CdmTab({
  rawHeader,
  students,
  identifiedQuestions,
  usernameCol,
  frameworkCandidates,
  rule,
  onChangeRule,
  masteryThreshold,
  cdmContext,
  cdmValidation,
  cdmResult,
  onSaveCdmResult,
  compareQInfo,
  onSaveCompareQInfo,
  onApplyResolvedQ,
  insights,
  onSaveInsight,
  initialSubView = 'dina',
}: CdmTabProps) {
  const [subView, setSubView] = useState<'dina' | 'compareq'>(initialSubView);
  const [maxIter, setMaxIter] = useState(60);
  const [tol, setTol] = useState(1e-4);
  const [running, setRunning] = useState(false);
  const [cdmError, setCdmError] = useState<string | null>(null);
  const [resolutionOutput, setResolutionOutput] = useState<{
    method: string;
    questionNames: string[];
    finalVectors: number[][];
    summary: string;
    rows: Array<{ question: string; skill: string; detail: string; value: string }>;
  } | null>(null);

  const isStale = cdmValidation.status === 'stale';
  const isUnavailable = cdmValidation.status === 'unavailable';
  const isCurrentCdm = cdmValidation.isValid && cdmResult !== null;
  const canGenerateInsight = canGenerateCdmInsight(cdmResult, cdmValidation);
  const cdmExportMetadata = useMemo(
    () => buildCdmExportMetadata(cdmValidation, cdmResult?.provenance),
    [cdmValidation, cdmResult?.provenance],
  );
  const staleActionReason = `${cdmValidation.summary}. Re-run DINA against the current dataset, Q-matrix, cohort, filters, and binarization rule before exporting or generating insights.`;

  const agreementGrid = useMemo(() => {
    if (frameworkCandidates.length < 2 || rawHeader.length === 0) return null;
    const grid = cdmBuildAgreementGrid(
      frameworkCandidates.map((c) => ({
        name: c.label,
        questionNames: c.questionNames,
        vectors: c.vectors,
      })),
      rawHeader,
    );
    return grid;
  }, [frameworkCandidates, rawHeader]);

  const handleComputeCompareInfo = () => {
    if (!agreementGrid) return;
    onSaveCompareQInfo({
      disputedCount: agreementGrid.disputedCount,
      unanimousCount: agreementGrid.unanimousCount,
      totalCells: agreementGrid.unanimousCount + agreementGrid.disputedCount,
      questionCount: agreementGrid.questions.length,
    });
  };

  const handleResolveMajority = () => {
    if (!agreementGrid) return;
    const res = cdmResolveByMajorityVote(agreementGrid.questions, agreementGrid.disputedCells, students, rule);
    setResolutionOutput({
      method: 'Majority vote (response-data tiebreaker)',
      questionNames: res.questionNames,
      finalVectors: res.finalVectors,
      summary: `${res.decidedCount} cell(s) resolved by majority vote; ${res.tiedCount} tie(s) broken using response data.`,
      rows: res.voteRows.map((r) => ({
        question: r.question,
        skill: r.skill,
        detail: `${r.ones}×1 vs ${r.zeros}×0${r.isTie ? ' (tie)' : ''}`,
        value: r.isTie ? String(r.tieResolution?.recommend ?? '—') : String(r.majorityValue),
      })),
    });
    handleComputeCompareInfo();
  };

  const handleResolveResponseData = () => {
    if (!agreementGrid || students.length === 0) return;
    const res = cdmResolveDisputedByResponseData(agreementGrid.questions, agreementGrid.disputedCells, students, rule);
    setResolutionOutput({
      method: 'Response-data residual minimization',
      questionNames: res.questionNames,
      finalVectors: res.finalVectors,
      summary: `Evaluated across ${res.studentCount} students (baseline residual ${res.baselineResidual}).`,
      rows: res.resolvedRows.map((r) => ({
        question: r.question,
        skill: r.skill,
        detail: `res(0)=${r.residual0} vs res(1)=${r.residual1}`,
        value: r.recommend === null ? 'tie' : String(r.recommend),
      })),
    });
    handleComputeCompareInfo();
  };

  const handleRunCdm = () => {
    setCdmError(null);
    if (students.length === 0 || identifiedQuestions.length === 0) {
      setCdmError('Load a raw dataset and Q-matrix framework before fitting the DINA model.');
      return;
    }
    setRunning(true);
    setTimeout(() => {
      try {
        const Q = identifiedQuestions.map((q) => q.vector);
        const { X } = cdmBuildBinaryMatrix(identifiedQuestions, students, rule);
        const fit = cdmFitDINA(X, Q, { maxIter, tol });
        const marginals = cdmMarginalMastery(fit.posterior, fit.patterns, 8);
        onSaveCdmResult({
          ...fit,
          marginals,
          studentsUsed: students,
          itemsUsed: identifiedQuestions,
          filterSnapshot: cdmContext.filterSnapshot,
          rule,
          provenance: buildCdmProvenance(cdmContext),
        });
      } catch (err) {
        setCdmError(err instanceof Error ? err.message : 'CDM fitting failed.');
      } finally {
        setRunning(false);
      }
    }, 30);
  };

  const popMastery = useMemo(() => {
    if (!cdmResult) return [];
    return SKILLS.map((name, j) => {
      const vals = cdmResult.marginals.map((row) => row[j] * 100);
      return {
        name,
        meanProb: mean(vals) ?? 0,
        pctMastered: vals.length ? (vals.filter((v) => v >= masteryThreshold).length / vals.length) * 100 : 0,
      };
    });
  }, [cdmResult, masteryThreshold]);

  const getCdmInsightData = (): SectionInsightData => ({
    stats:
      isCurrentCdm && cdmResult
        ? [
            { label: 'Students fit', value: String(cdmResult.studentsUsed.length) },
            { label: 'Items', value: String(cdmResult.itemsUsed.length) },
            { label: 'Log-likelihood', value: cdmResult.loglik.toFixed(1) },
            { label: 'Iterations', value: String(cdmResult.iterations) },
          ]
        : [],
    tables: isCurrentCdm
      ? [
          {
            headers: ['Skill', 'Mean Mastery %', `% >= ${masteryThreshold}%`],
            rows: popMastery.map((p) => [p.name, `${p.meanProb.toFixed(1)}%`, `${p.pctMastered.toFixed(1)}%`]),
          },
        ]
      : [],
    notes:
      isCurrentCdm && cdmResult?.provenance
        ? [
            `Provenance status: ${cdmValidation.status}`,
            `Model: ${cdmResult.provenance.modelType}`,
            `Dataset: ${cdmResult.provenance.datasetLabel}`,
            `Q-matrix: ${cdmResult.provenance.qMatrixLabel}`,
            `Binarization rule: ${cdmResult.provenance.rule}`,
          ]
        : [`Provenance status: ${cdmValidation.status}`],
  });

  const getCompareQInsightData = (): SectionInsightData => ({
    stats: agreementGrid
      ? [
          { label: 'Frameworks', value: String(frameworkCandidates.length) },
          { label: 'Questions', value: String(agreementGrid.questions.length) },
          { label: 'Unanimous cells', value: String(agreementGrid.unanimousCount) },
          { label: 'Disputed cells', value: String(agreementGrid.disputedCount) },
        ]
      : [],
    tables: [],
    notes: compareQInfo ? [`Saved comparison: ${compareQInfo.disputedCount} disputes`] : [],
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">CDM Analysis</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {subView === 'dina'
              ? 'Choose your settings and run DINA to estimate student skill mastery.'
              : 'Review Q-matrix disagreements and apply a resolved mapping.'}
          </p>
        </div>
        <div className="inline-flex rounded border border-hairline bg-panel text-xs">
          <button
            type="button"
            onClick={() => setSubView('dina')}
            className={`px-3.5 py-2 font-medium ${subView === 'dina' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            Run DINA model
          </button>
          <button
            type="button"
            onClick={() => {
              setSubView('compareq');
              if (agreementGrid) handleComputeCompareInfo();
            }}
            className={`px-3.5 py-2 font-medium ${subView === 'compareq' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            Compare Q-matrices ({frameworkCandidates.length})
          </button>
        </div>
      </div>

      {subView === 'dina' ? (
        <div className="space-y-6">
          <section className="rounded border border-hairline bg-panel p-5">
            <div className="flex flex-wrap items-end gap-4">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Binarization rule</span>
                <select
                  value={rule}
                  onChange={(e) => onChangeRule(e.target.value as CdmBinarizeRule)}
                  className="rounded border border-hairline bg-canvas px-2.5 py-1.5 text-ink"
                >
                  <option value="auto">Auto (0 = missing, &gt;0 = 1, &lt;0 = 0)</option>
                  <option value="gt0">Score &gt; 0 is correct</option>
                  <option value="eqmax">Exact max score is correct</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Max EM iterations</span>
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={maxIter}
                  onChange={(e) => setMaxIter(Math.max(10, Math.min(200, Number(e.target.value) || 60)))}
                  className="w-24 rounded border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-ink"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Tolerance</span>
                <input
                  type="number"
                  step={0.0001}
                  min={0.000001}
                  value={tol}
                  onChange={(e) => setTol(Math.max(1e-6, Number(e.target.value) || 1e-4))}
                  className="w-28 rounded border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-ink"
                />
              </label>
              <button
                type="button"
                onClick={handleRunCdm}
                disabled={running || students.length === 0 || identifiedQuestions.length === 0}
                className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {running ? 'Fitting EM…' : 'Run DINA analysis'}
              </button>
            </div>
            {cdmError && (
              <div className="mt-3 flex items-center gap-2 rounded border border-rust/30 bg-rust-soft p-2.5 text-xs text-rust">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {cdmError}
              </div>
            )}
          </section>

          {(isStale || isUnavailable) && (
            <div className="flex items-start gap-2 rounded border border-amber/40 bg-amber-soft p-3 text-xs text-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
              <div>
                <span className="font-semibold">{cdmValidation.summary}.</span> {cdmValidation.detail}
                {cdmResult?.provenance && (
                  <span className="mt-1 block text-[11px] text-ink-soft">
                    Previous fit: {cdmResult.provenance.datasetLabel} · {cdmResult.provenance.qMatrixLabel} · {cdmResult.provenance.cohortSize} students · rule {cdmResult.provenance.rule}.
                  </span>
                )}
              </div>
            </div>
          )}

          {cdmValidation.status === 'current' && cdmResult?.provenance && (
            <div className="flex items-center gap-2 rounded border border-accent/30 bg-accent-soft/40 px-3 py-2 text-xs text-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                Current for {cdmResult.provenance.datasetLabel} · {cdmResult.provenance.qMatrixLabel} ·{' '}
                {cdmResult.provenance.cohortSize} students · {cdmResult.provenance.itemCount} items · rule{' '}
                {cdmResult.provenance.rule}.
              </span>
            </div>
          )}

          {cdmResult && (
            <>
              {(isStale || isUnavailable) && (
                <p className="text-xs font-medium text-amber">
                  Shown below for inspection only — not active as current analytical evidence.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Students fit', value: String(cdmResult.studentsUsed.length) },
                  { label: 'Items modeled', value: String(cdmResult.itemsUsed.length) },
                  { label: 'Log-likelihood', value: cdmResult.loglik.toFixed(1) },
                  { label: 'EM iterations', value: String(cdmResult.iterations) },
                ].map((k) => (
                  <div key={k.label} className="rounded border border-hairline bg-panel p-3.5">
                    <div className="text-[11px] uppercase tracking-wider text-ink-soft">{k.label}</div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{k.value}</div>
                  </div>
                ))}
              </div>

              <section className="rounded border border-hairline bg-panel p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-lg font-medium text-ink">
                      Population skill mastery
                      {(isStale || isUnavailable) && (
                        <span className="ml-2 font-mono text-[11px] font-normal uppercase tracking-wider text-amber">
                          Historical inspection only
                        </span>
                      )}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={!isCurrentCdm}
                    title={!isCurrentCdm ? staleActionReason : 'Download CDM student mastery CSV with provenance metadata'}
                    onClick={() => {
                      const prepared = prepareCdmStudentExport(cdmResult, cdmValidation, (r) =>
                        cdmBuildStudentExportRows(
                          r.itemsUsed,
                          r.studentsUsed,
                          r.marginals,
                          usernameCol,
                          masteryThreshold,
                        ),
                      );
                      if (!prepared.allowed) {
                        setCdmError(prepared.reason);
                        return;
                      }
                      triggerCsvDownload(prepared.rows, 'cdm_student_mastery.csv');
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Export student mastery CSV
                  </button>
                </div>
                {!isCurrentCdm && (
                  <p className="mb-3 text-xs text-ink-soft">
                    CSV exports and AI insights are disabled while this fit is {cdmValidation.status}. Re-run DINA to refresh current outputs.
                  </p>
                )}
                <SimpleBarChartSvg
                  items={popMastery.map((p) => ({ label: p.name, value: p.meanProb }))}
                  ariaLabel="CDM population mastery probabilities"
                />
                <AiInsightBlock
                  sectionKey="cdm"
                  sectionTitle="CDM Analysis results"
                  category="diagnostic"
                  insight={insights.cdm}
                  onSaveInsight={onSaveInsight}
                  getData={getCdmInsightData}
                  disabled={!canGenerateInsight}
                  disabledReason={!canGenerateInsight ? staleActionReason : undefined}
                  historicalWarning={
                    !canGenerateInsight
                      ? 'Historical AI summary from a previous CDM fit — not active as current analytical evidence.'
                      : undefined
                  }
                />
              </section>

              <section className="rounded border border-hairline bg-panel p-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-lg font-medium text-ink">
                    Item quality parameters (slip, guess, IDI)
                    {(isStale || isUnavailable) && (
                      <span className="ml-2 font-mono text-[11px] font-normal uppercase tracking-wider text-amber">
                        Historical inspection only
                      </span>
                    )}
                  </h2>
                  {!isCurrentCdm && (
                    <span className="text-xs text-ink-soft">CSV export disabled ({cdmValidation.status})</span>
                  )}
                </div>
                <DataTable
                  compact
                  headers={['Question', 'Tier', 'Slip (s)', 'Guess (g)', 'IDI (1 - s - g)', 'Flag']}
                  rows={cdmResult.itemsUsed.map((q, j) => {
                    const s = cdmResult.s[j];
                    const g = cdmResult.g[j];
                    const idi = 1 - s - g;
                    const flag = idi < 0.2 ? 'Low discrim' : s > 0.35 ? 'High slip' : g > 0.35 ? 'High guess' : 'OK';
                    return [q.name, q.tier ?? '—', s.toFixed(3), g.toFixed(3), idi.toFixed(3), flag];
                  })}
                  filename={isCurrentCdm ? 'cdm_item_parameters.csv' : undefined}
                  exportMetadata={isCurrentCdm ? cdmExportMetadata : undefined}
                />
              </section>

              <section className="rounded border border-hairline bg-panel p-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-lg font-medium text-ink">
                    Per-student mastery probabilities
                    {(isStale || isUnavailable) && (
                      <span className="ml-2 font-mono text-[11px] font-normal uppercase tracking-wider text-amber">
                        Historical inspection only
                      </span>
                    )}
                  </h2>
                  {!isCurrentCdm && (
                    <span className="text-xs text-ink-soft">CSV export disabled ({cdmValidation.status})</span>
                  )}
                </div>
                <DataTable
                  compact
                  headers={['Username', ...SKILLS.map((s) => s.split(' ')[0])]}
                  rows={cdmResult.studentsUsed.slice(0, 300).map((row, i) => [
                    usernameCol >= 0 ? String(row[usernameCol] ?? '').trim() || '(blank)' : `Row ${i + 1}`,
                    ...cdmResult.marginals[i].map((p) => `${(p * 100).toFixed(1)}%`),
                  ])}
                  filename={isCurrentCdm ? 'cdm_student_table.csv' : undefined}
                  exportMetadata={isCurrentCdm ? cdmExportMetadata : undefined}
                />
              </section>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {frameworkCandidates.length < 2 || !agreementGrid ? (
            <div className="rounded border border-hairline bg-panel p-8 text-center text-sm text-ink-soft">
              Upload at least two Q-matrix frameworks on Data Upload to compare them.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded border border-hairline bg-panel p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-ink-soft">Unanimous cells</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent">
                    {agreementGrid.unanimousCount}
                  </div>
                </div>
                <div className="rounded border border-hairline bg-panel p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-ink-soft">Disputed cells</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rust">
                    {agreementGrid.disputedCount}
                  </div>
                </div>
                <div className="rounded border border-hairline bg-panel p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-ink-soft">Agreement rate</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                    {(
                      (agreementGrid.unanimousCount /
                        Math.max(1, agreementGrid.unanimousCount + agreementGrid.disputedCount)) *
                      100
                    ).toFixed(1)}
                    %
                  </div>
                </div>
              </div>

              <section className="rounded border border-hairline bg-panel p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-medium text-ink">Resolve Q-matrix disagreements</h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleResolveMajority}
                      className="rounded border border-accent bg-panel px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent hover:text-white"
                    >
                      Resolve by majority vote
                    </button>
                    <button
                      type="button"
                      onClick={handleResolveResponseData}
                      className="rounded bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      Resolve by response data
                    </button>
                  </div>
                </div>

                <DataTable
                  compact
                  headers={['Question', ...SKILLS.map((s) => s.split(' ')[0])]}
                  rows={agreementGrid.questions.map((q) => [
                    q.displayName,
                    ...SKILLS.map((_, k) => {
                      const vals = q.entries.map((e) => e.vector[k]);
                      const same = vals.every((v) => v === vals[0]);
                      return same ? String(vals[0]) : vals.join('/');
                    }),
                  ])}
                  cellStyle={(_, cIdx, val) => {
                    if (cIdx > 0 && val.includes('/')) {
                      return { backgroundColor: 'var(--color-rust-soft)', color: 'var(--color-rust)', fontWeight: 600 };
                    }
                    return undefined;
                  }}
                  filename="qmatrix_agreement_grid.csv"
                />

                {resolutionOutput && (
                  <div className="mt-5 space-y-3 rounded border border-accent/30 bg-accent-soft/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                          <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                          {resolutionOutput.method}
                        </div>
                        <p className="mt-0.5 text-xs text-ink-soft">{resolutionOutput.summary}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerCsvDownload(
                              [
                                ['Question', ...SKILLS],
                                ...resolutionOutput.questionNames.map((n, i) => [n, ...resolutionOutput.finalVectors[i]]),
                              ],
                              'resolved_qmatrix.csv',
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded border border-hairline bg-panel px-2.5 py-1 text-xs font-medium text-ink hover:border-accent"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onApplyResolvedQ({
                              questionNames: resolutionOutput.questionNames,
                              vectors: resolutionOutput.finalVectors,
                              sourceLabel: resolutionOutput.method,
                            })
                          }
                          className="rounded bg-accent px-3 py-1 text-xs font-semibold text-white hover:bg-accent-hover"
                        >
                          Apply as active Q-matrix
                        </button>
                      </div>
                    </div>
                    {resolutionOutput.rows.length > 0 && (
                      <DataTable
                        compact
                        headers={['Question', 'Skill', 'Evidence', 'Resolved Value']}
                        rows={resolutionOutput.rows.map((r) => [r.question, r.skill, r.detail, r.value])}
                      />
                    )}
                  </div>
                )}

                <AiInsightBlock
                  sectionKey="compareq"
                  sectionTitle="Compare Q-matrices"
                  category="diagnostic"
                  insight={insights.compareq}
                  onSaveInsight={onSaveInsight}
                  getData={getCompareQInsightData}
                />
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
