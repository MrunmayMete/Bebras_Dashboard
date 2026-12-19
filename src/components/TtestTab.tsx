import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  SKILLS,
  type CsvLibraryEntry,
  type FrameworkData,
  type GeneratedInsight,
  type SectionInsightData,
  type TtestColumnStat,
  type TtestRun,
} from '../lib/types';
import {
  buildTtestLabel,
  computeSkillMatrixForDataset,
  smartFindColumn,
} from '../lib/parser';
import { dLabel, dPracticalMeaning, mean, runTwoSampleTTest } from '../lib/stats';
import { BoxPlotSvg, RadarChartSvg } from './Charts';
import { DataTable } from './DataTable';
import { AiInsightBlock } from './AiInsightBlock';

interface TtestTabProps {
  rawFiles: CsvLibraryEntry[];
  framework: FrameworkData | null;
  runs: TtestRun[];
  activeRunId: number | null;
  onAddRun: (run: TtestRun) => void;
  onRemoveRun: (id: number) => void;
  onSelectRun: (id: number) => void;
  insights: Record<string, GeneratedInsight>;
  onSaveInsight: (key: string, insight: GeneratedInsight) => void;
}

const COMPARE_TARGETS = ['Total', ...SKILLS];

export function TtestTab({
  rawFiles,
  framework,
  runs,
  activeRunId,
  onAddRun,
  onRemoveRun,
  onSelectRun,
  insights,
  onSaveInsight,
}: TtestTabProps) {
  const [fileAId, setFileAId] = useState<number>(rawFiles[0]?.id ?? 0);
  const [fileBId, setFileBId] = useState<number>(rawFiles[1]?.id ?? rawFiles[0]?.id ?? 0);
  const [selectedCols, setSelectedCols] = useState<Set<string>>(() => new Set(COMPARE_TARGETS));
  const [error, setError] = useState<string | null>(null);

  const effectiveA = rawFiles.find((f) => f.id === fileAId) ?? rawFiles[0];
  const effectiveB = rawFiles.find((f) => f.id === fileBId) ?? rawFiles[1] ?? rawFiles[0];

  const activeRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) ?? runs[runs.length - 1] ?? null,
    [runs, activeRunId],
  );

  const toggleCol = (col: string) => {
    setSelectedCols((prev) => {
      const next = new Set(prev);
      if (next.has(col)) next.delete(col);
      else next.add(col);
      return next;
    });
  };

  const handleRun = () => {
    setError(null);
    if (!effectiveA || !effectiveB) {
      setError('Upload at least two raw score datasets to run a t-test.');
      return;
    }
    if (effectiveA.id === effectiveB.id) {
      setError('Choose two different raw datasets to compare.');
      return;
    }
    if (selectedCols.size === 0) {
      setError('Select at least one measure to compare.');
      return;
    }

    const nameA = buildTtestLabel(effectiveA.label, effectiveB.label);
    const nameB = buildTtestLabel(effectiveB.label, effectiveA.label);

    const headerA = effectiveA.rows[0] ?? [];
    const dataRowsA = effectiveA.rows.slice(1);
    const headerB = effectiveB.rows[0] ?? [];
    const dataRowsB = effectiveB.rows.slice(1);

    const matA = computeSkillMatrixForDataset(headerA, dataRowsA, framework);
    const matB = computeSkillMatrixForDataset(headerB, dataRowsB, framework);

    const statsList: TtestColumnStat[] = [];
    const skippedColumns: string[] = [];

    for (const col of COMPARE_TARGETS) {
      if (!selectedCols.has(col)) continue;
      let valsA: number[] = [];
      let valsB: number[] = [];

      if (col === 'Total') {
        if (matA.matchedCount > 0 && matB.matchedCount > 0) {
          valsA = matA.totalPercent.filter((v): v is number => v !== null);
          valsB = matB.totalPercent.filter((v): v is number => v !== null);
        } else {
          const idxA = smartFindColumn(headerA, 'total').col;
          const idxB = smartFindColumn(headerB, 'total').col;
          if (idxA >= 0) valsA = dataRowsA.map((r) => parseFloat(r[idxA])).filter((v) => !Number.isNaN(v));
          if (idxB >= 0) valsB = dataRowsB.map((r) => parseFloat(r[idxB])).filter((v) => !Number.isNaN(v));
        }
      } else {
        const sIdx = SKILLS.indexOf(col as (typeof SKILLS)[number]);
        valsA = matA.skillMatrix.map((r) => r[sIdx]).filter((v): v is number => v !== null);
        valsB = matB.skillMatrix.map((r) => r[sIdx]).filter((v): v is number => v !== null);
      }

      const res = runTwoSampleTTest(col, nameA, valsA, nameB, valsB);
      if (res) statsList.push(res);
      else skippedColumns.push(col);
    }

    if (statsList.length === 0) {
      setError('No comparable numeric data found. Ensure a Q-matrix framework is loaded for skill comparisons.');
      return;
    }

    const hasAllSkills = SKILLS.every((s) => statsList.some((st) => st.colLabel === s));
    const radarMeansA = hasAllSkills
      ? SKILLS.map((_, j) => mean(matA.skillMatrix.map((r) => r[j]).filter((v): v is number => v !== null)))
      : null;
    const radarMeansB = hasAllSkills
      ? SKILLS.map((_, j) => mean(matB.skillMatrix.map((r) => r[j]).filter((v): v is number => v !== null)))
      : null;

    onAddRun({
      id: Date.now(),
      label: `${nameA} vs ${nameB}`,
      progA: nameA,
      progB: nameB,
      hasAllSkills,
      radarMeansA,
      radarMeansB,
      stats: statsList,
      skippedColumns,
    });
  };

  const getInsightData = (): SectionInsightData => ({
    stats: activeRun
      ? [
          { label: 'Comparison', value: activeRun.label },
          { label: 'Tests run', value: String(activeRun.stats.length) },
          { label: 'Significant (p<0.05)', value: String(activeRun.stats.filter((s) => s.sig).length) },
        ]
      : [],
    tables: activeRun
      ? [
          {
            headers: ['Measure', activeRun.progA, activeRun.progB, 'p-value', "Cohen's d"],
            rows: activeRun.stats.map((s) => [
              s.colLabel,
              s.m1.toFixed(1),
              s.m2.toFixed(1),
              s.pValue < 0.001 ? '<0.001' : s.pValue.toFixed(3),
              s.cohensD.toFixed(2),
            ]),
          },
        ]
      : [],
    notes: [],
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">T-test comparison</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Compare any two raw score datasets with Student’s and Welch’s independent t-tests, F-test variance checks, Cohen’s d, and 95% confidence intervals.
        </p>
      </div>

      {rawFiles.length < 2 ? (
        <div className="rounded border border-hairline bg-panel p-8 text-center text-sm text-ink-soft">
          Upload at least two raw score datasets on the Data Upload tab (or click “Load sample data”) to run a group comparison.
        </div>
      ) : (
        <section className="rounded border border-hairline bg-panel p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-ink">Group A dataset</span>
              <select
                value={effectiveA?.id ?? ''}
                onChange={(e) => setFileAId(Number(e.target.value))}
                className="w-full rounded border border-hairline bg-canvas px-2.5 py-2 text-ink"
              >
                {rawFiles.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-ink">Group B dataset</span>
              <select
                value={effectiveB?.id ?? ''}
                onChange={(e) => setFileBId(Number(e.target.value))}
                className="w-full rounded border border-hairline bg-canvas px-2.5 py-2 text-ink"
              >
                {rawFiles.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-ink">Measures to compare</div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
              {COMPARE_TARGETS.map((col) => (
                <label key={col} className="inline-flex cursor-pointer items-center gap-1.5 text-ink">
                  <input
                    type="checkbox"
                    checked={selectedCols.has(col)}
                    onChange={() => toggleCol(col)}
                    className="accent-accent"
                  />
                  {col}
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 rounded bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Run comparison
            </button>
            {error && <span className="text-xs text-rust">{error}</span>}
          </div>
        </section>
      )}

      {/* Chrome-style multi-run tabs */}
      {runs.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 border-b border-hairline">
            {runs.map((run) => {
              const active = activeRun?.id === run.id;
              return (
                <div
                  key={run.id}
                  className={`inline-flex items-center gap-2 rounded-t border border-b-0 px-3 py-1.5 text-xs ${
                    active
                      ? 'border-hairline bg-panel font-semibold text-ink'
                      : 'border-transparent bg-panel-subtle/60 text-ink-soft hover:text-ink'
                  }`}
                >
                  <button type="button" onClick={() => onSelectRun(run.id)} className="max-w-[340px] truncate">
                    {run.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveRun(run.id)}
                    aria-label={`Close ${run.label}`}
                    className="rounded p-0.5 hover:bg-panel-subtle hover:text-rust"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          {activeRun && (
            <div className="space-y-5">
              {activeRun.hasAllSkills && activeRun.radarMeansA && activeRun.radarMeansB && (
                <section className="rounded border border-hairline bg-panel p-5">
                  <h2 className="mb-2 font-serif text-lg font-medium text-ink">8-skill overlay comparison</h2>
                  <RadarChartSvg
                    series={[
                      { label: activeRun.progA, values: activeRun.radarMeansA, color: 'var(--color-accent)' },
                      { label: activeRun.progB, values: activeRun.radarMeansB, color: 'var(--color-slate-blue)' },
                    ]}
                  />
                </section>
              )}

              <section className="rounded border border-hairline bg-panel p-5">
                <h2 className="mb-3 font-serif text-lg font-medium text-ink">Summary statistics</h2>
                <DataTable
                  compact
                  headers={[
                    'Measure',
                    `${activeRun.progA} Mean`,
                    `${activeRun.progB} Mean`,
                    'Diff',
                    '95% CI',
                    'Test',
                    'p-value',
                    "Cohen's d",
                    'Effect',
                  ]}
                  rows={activeRun.stats.map((s) => [
                    s.colLabel,
                    `${s.m1.toFixed(1)} (n=${s.n1})`,
                    `${s.m2.toFixed(1)} (n=${s.n2})`,
                    `${s.diff >= 0 ? '+' : ''}${s.diff.toFixed(1)}`,
                    `[${s.ciLow.toFixed(1)}, ${s.ciHigh.toFixed(1)}]`,
                    s.recommended,
                    s.pValue < 0.001 ? '<0.001' : s.pValue.toFixed(3),
                    s.cohensD.toFixed(2),
                    `${s.sig ? 'Sig. · ' : 'NS · '}${dLabel(s.cohensD)}`,
                  ])}
                  filename="ttest_summary.csv"
                />
                <AiInsightBlock
                  sectionKey="ttest"
                  sectionTitle="T-test results"
                  category="diagnostic"
                  insight={insights.ttest}
                  onSaveInsight={onSaveInsight}
                  getData={getInsightData}
                />
              </section>

              <div className="grid gap-4 md:grid-cols-2">
                {activeRun.stats.map((s) => (
                  <div key={s.colLabel} className="rounded border border-hairline bg-panel p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">{s.colLabel}</h3>
                      <span className={`font-mono text-xs ${s.sig ? 'text-accent' : 'text-ink-soft'}`}>
                        p = {s.pValue < 0.001 ? '<0.001' : s.pValue.toFixed(3)} · d = {s.cohensD.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <BoxPlotSvg
                        labelA={s.nameA}
                        dataA={s.dataA}
                        labelB={s.nameB}
                        dataB={s.dataB}
                        title={s.colLabel}
                      />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      {s.sig ? (
                        <>
                          <span className="font-medium text-ink">{s.higherName}</span> leads by{' '}
                          <span className="font-mono">{s.absDiff.toFixed(1)}</span> pts — {dPracticalMeaning(s.cohensD)}.
                        </>
                      ) : (
                        <>No statistically significant difference at p &lt; 0.05 (F-test p = {s.fP.toFixed(3)}).</>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
