import {
  SKILLS,
  type CdmResult,
  type CompareQInfo,
  type GeneratedInsight,
  type MatchedQuestion,
  type TtestRun,
} from '../lib/types';
import { mean } from '../lib/stats';
import type { CdmValidationResult } from '../lib/cdmProvenance';
import type { RecommendationItem } from '../lib/recommendations';

interface PrintReportProps {
  mode: 'full' | 'recommendations';
  rawLabel: string;
  fwLabel: string;
  studentCount: number;
  identifiedQuestions: MatchedQuestion[];
  skillMatrix: (number | null)[][];
  masterySourceLabel: string;
  masteryThreshold: number;
  benchmark: number;
  insights: Record<string, GeneratedInsight>;
  cdmResult: CdmResult | null;
  cdmValidation: CdmValidationResult;
  compareQInfo: CompareQInfo | null;
  ttestRuns: TtestRun[];
  printRecs: RecommendationItem[];
}

export function PrintReport({
  mode,
  rawLabel,
  fwLabel,
  studentCount,
  identifiedQuestions,
  skillMatrix,
  masterySourceLabel,
  masteryThreshold,
  benchmark,
  insights,
  cdmResult,
  cdmValidation,
  compareQInfo,
  ttestRuns,
  printRecs,
}: PrintReportProps) {
  const skillMeans = SKILLS.map((name, j) => {
    const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
    return {
      name,
      mean: mean(vals) ?? 0,
      mastered: vals.length ? (vals.filter((v) => v >= masteryThreshold).length / vals.length) * 100 : 0,
    };
  });

  if (mode === 'recommendations') {
    return (
      <div id="printReport" className="p-8 font-sans text-ink">
        <h1 className="font-serif text-2xl font-semibold">Bebras Skills — Selected Recommendations</h1>
        <p className="mt-1 text-xs text-ink-soft">
          Dataset: {rawLabel || '—'} · Students: {studentCount} · Generated {new Date().toLocaleDateString()}
        </p>
        <div className="mt-6 space-y-5">
          {printRecs.map((rec) => (
            <div key={rec.id} className="print-section border border-hairline p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-soft">
                #{rec.num} · {rec.category} · Priority {rec.severity}/100
              </div>
              <h2 className="mt-1 font-serif text-lg font-medium">{rec.title}</h2>
              <p className="mt-1 text-sm">{rec.summary}</p>
              <p className="mt-1 text-xs text-ink-soft">{rec.detail}</p>
              {rec.evidenceRows && (
                <table className="mt-3">
                  <thead>
                    <tr>
                      {rec.evidenceRows.headers.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rec.evidenceRows.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((c, ci) => (
                          <td key={ci}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div id="printReport" className="p-8 font-sans text-ink">
      <div className="print-section border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-semibold">Bebras Student Skills Report</h1>
        <p className="mt-1 text-xs text-ink-soft">
          Raw dataset: {rawLabel || '—'} · Q-matrix: {fwLabel || '—'} · Students: {studentCount} · Mastery source: {masterySourceLabel} · Benchmark: {benchmark}% · Mastery: {masteryThreshold}%
        </p>
      </div>

      <div className="print-section mt-6">
        <h2 className="font-serif text-xl font-medium">Skill Performance Summary</h2>
        <table className="mt-2">
          <thead>
            <tr>
              <th>Skill</th>
              <th>Mean %</th>
              <th>% ≥ {masteryThreshold}% Mastery</th>
            </tr>
          </thead>
          <tbody>
            {skillMeans.map((s) => (
              <tr key={s.name}>
                <td>{s.name}</td>
                <td>{s.mean.toFixed(1)}%</td>
                <td>{s.mastered.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {Object.keys(insights).length > 0 && (
        <div className="print-section print-page-break">
          <h2 className="font-serif text-xl font-medium">Generated AI Section Summaries</h2>
          <div className="mt-3 space-y-3">
            {Object.entries(insights).map(([key, ins]) =>
              key === 'cdm' && !cdmValidation.isValid ? (
                <div key={key} className="border border-hairline p-3">
                  <div className="text-xs font-semibold">
                    {ins.title} ({ins.category}) — Omitted from current evidence
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    {cdmValidation.summary}. Prior CDM AI summary is excluded until DINA is re-run against the current inputs.
                  </p>
                </div>
              ) : (
                <div key={key} className="border border-hairline p-3">
                  <div className="text-xs font-semibold">
                    {ins.title} ({ins.category})
                  </div>
                  <p className="mt-1 text-xs leading-relaxed">{ins.text}</p>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {cdmResult && (
        <div className="print-section">
          <h2 className="font-serif text-xl font-medium">CDM DINA Summary</h2>
          {cdmValidation.isValid ? (
            <p className="text-xs text-ink-soft">
              Current fit · Students fit: {cdmResult.studentsUsed.length} · Items: {cdmResult.itemsUsed.length} · Log-likelihood: {cdmResult.loglik.toFixed(1)} · Iterations: {cdmResult.iterations} · Rule: {cdmResult.rule}
            </p>
          ) : (
            <p className="text-xs text-ink-soft">
              {cdmValidation.summary}. {cdmValidation.detail} Prior estimates are omitted from current evidence.
            </p>
          )}
        </div>
      )}

      {compareQInfo && (
        <div className="print-section">
          <h2 className="font-serif text-xl font-medium">Q-matrix Agreement</h2>
          <p className="text-xs text-ink-soft">
            {compareQInfo.unanimousCount}/{compareQInfo.totalCells} unanimous cells · {compareQInfo.disputedCount} disputed across {compareQInfo.questionCount} questions.
          </p>
        </div>
      )}

      {ttestRuns.length > 0 && (
        <div className="print-section">
          <h2 className="font-serif text-xl font-medium">T-test Comparisons</h2>
          {ttestRuns.map((run) => (
            <div key={run.id} className="mt-3">
              <div className="text-xs font-semibold">{run.label}</div>
              <table className="mt-1">
                <thead>
                  <tr>
                    <th>Measure</th>
                    <th>{run.progA}</th>
                    <th>{run.progB}</th>
                    <th>p-value</th>
                    <th>Cohen's d</th>
                  </tr>
                </thead>
                <tbody>
                  {run.stats.map((s) => (
                    <tr key={s.colLabel}>
                      <td>{s.colLabel}</td>
                      <td>{s.m1.toFixed(1)}</td>
                      <td>{s.m2.toFixed(1)}</td>
                      <td>{s.pValue < 0.001 ? '<0.001' : s.pValue.toFixed(3)}</td>
                      <td>{s.cohensD.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {identifiedQuestions.length > 0 && (
        <div className="print-section print-page-break">
          <h2 className="font-serif text-xl font-medium">Matched Q-matrix</h2>
          <table className="mt-2">
            <thead>
              <tr>
                <th>Question</th>
                <th>Tier</th>
                {SKILLS.map((s) => (
                  <th key={s}>{s.split(' ')[0]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {identifiedQuestions.map((q) => (
                <tr key={q.name}>
                  <td>{q.name}</td>
                  <td>{q.tier ?? '—'}</td>
                  {q.vector.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
