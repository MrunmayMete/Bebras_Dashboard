import { createContext, useContext, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  CHART_COLORS,
  DECILE_LABELS,
  SKILLS,
  TIER_ORDER,
  type DendrogramNode,
  type GeneratedInsight,
  type MatchedQuestion,
  type RoleColumns,
  type SchoolClusterMetric,
  type SectionInsightData,
  type StudentTierPercents,
  type ThresholdSettings,
  type TierName,
} from '../lib/types';
import {
  abilityBandIndex,
  computeStudentTotalPercent,
  decileBinIndex,
  schoolLabel,
} from '../lib/parser';
import {
  annotateDendrogramNode,
  computeManualClusters,
  mean,
  median,
  mode,
  stdDev,
} from '../lib/stats';
import {
  buildSchoolDendrogram,
  computeClusterGroups,
  computeOutperformingMiddleSchools,
  computeQuestionDiscrimination,
  computeSchoolAggregates,
  computeSkillCorrelations,
} from '../lib/recommendations';
import { DataTable } from './DataTable';
import {
  BulletChartSvg,
  DendrogramSvg,
  NetworkGraphSvg,
  PieChartSvg,
  RadarChartSvg,
  ScatterChartSvg,
  SimpleBarChartSvg,
  SlopeChartSvg,
  StackedBarChartSvg,
} from './Charts';
import { AiInsightBlock } from './AiInsightBlock';
import { computeDimensionBreakdown, type BreakdownDimension } from '../lib/breakdowns';

interface DashboardTabProps {
  students: string[][];
  totalStudentsUnfiltered: number;
  roleCols: RoleColumns;
  skillMatrix: (number | null)[][];
  tierPercents: StudentTierPercents[];
  identifiedQuestions: MatchedQuestion[];
  masterySource: 'scoring' | 'cdm';
  thresholds: ThresholdSettings;
  onUpdateThresholds: (patch: Partial<ThresholdSettings>) => void;
  insights: Record<string, GeneratedInsight>;
  onSaveInsight: (key: string, insight: GeneratedInsight) => void;
  openSections: Record<string, boolean>;
  onToggleSection: (key: string, open: boolean) => void;
  onGoToUpload: () => void;
  onOpenBreakdown: (dim: BreakdownDimension) => void;
  titleOverride?: string;
  subtitleOverride?: string;
  visibleSections?: string[];
}

const SectionVisibilityContext = createContext<Set<string> | null>(null);

function heatBg(val: number | null, min = 0, max = 100): React.CSSProperties | undefined {
  if (val === null || Number.isNaN(val)) return undefined;
  const ratio = Math.max(0, Math.min(1, (val - min) / (max - min || 1)));
  if (ratio < 0.35) return { backgroundColor: `rgba(155, 71, 40, ${0.18 + (0.35 - ratio) * 0.45})` };
  if (ratio > 0.65) return { backgroundColor: `rgba(36, 83, 67, ${0.14 + (ratio - 0.65) * 0.5})` };
  return { backgroundColor: `rgba(168, 116, 36, 0.14)` };
}

function corrBg(val: number | null): React.CSSProperties | undefined {
  if (val === null || Number.isNaN(val)) return undefined;
  const a = Math.min(0.45, Math.abs(val) * 0.5);
  return val >= 0
    ? { backgroundColor: `rgba(36, 83, 67, ${a})` }
    : { backgroundColor: `rgba(155, 71, 40, ${a})` };
}

function SectionCard({
  sectionKey,
  number,
  title,
  headline,
  metric,
  metricLabel,
  metricTone = 'default',
  band,
  open,
  onToggle,
  children,
}: {
  sectionKey: string;
  number: string;
  title: string;
  headline: string;
  metric?: string;
  metricLabel?: string;
  metricTone?: 'default' | 'accent' | 'rust';
  band: 'descriptive' | 'diagnostic' | 'prescriptive';
  open: boolean;
  onToggle: (next: boolean) => void;
  children: React.ReactNode;
}) {
  const visibleSet = useContext(SectionVisibilityContext);
  if (visibleSet && !visibleSet.has(sectionKey)) return null;

  const bandLabel =
    band === 'descriptive'
      ? 'text-accent'
      : band === 'diagnostic'
        ? 'text-slate-blue'
        : 'text-rust';

  const metricColor =
    metricTone === 'accent'
      ? 'text-accent'
      : metricTone === 'rust'
        ? 'text-rust'
        : 'text-ink';

  return (
    <details
      id={`section-${sectionKey}`}
      className={`section-accordion scroll-mt-36 rounded border border-hairline bg-panel transition-colors hover:border-accent/50 ${
        open ? 'md:col-span-2' : 'flex flex-col'
      }`}
      open={open}
      onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary
        className={`flex cursor-pointer list-none justify-between gap-3 px-5 py-5 hover:bg-panel-subtle/40 ${
          open ? 'items-center' : 'min-h-[196px] flex-col'
        }`}
      >
        <div className={open ? 'min-w-0 flex-1' : 'flex h-full w-full flex-col justify-between gap-4'}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider">
                <span className="font-mono text-ink-soft">{number}</span>
                <span aria-hidden="true" className="text-hairline">
                  ·
                </span>
                <span className={bandLabel}>{band}</span>
              </div>
              <h2 className="mt-1 font-serif text-xl font-medium tracking-tight text-ink">{title}</h2>
            </div>
            {!open && (
              <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
            )}
          </div>

          {!open && metric && (
            <div className="flex items-baseline gap-2">
              <span className={`font-mono text-3xl font-semibold tabular-nums ${metricColor}`}>{metric}</span>
              {metricLabel && <span className="text-xs text-ink-soft">{metricLabel}</span>}
            </div>
          )}

          <p className="text-xs text-ink-soft">{headline}</p>
        </div>

        {open && (
          <ChevronDown
            className="h-4 w-4 shrink-0 rotate-180 text-ink-soft transition-transform"
            aria-hidden="true"
          />
        )}
      </summary>
      <div className="border-t border-hairline p-5">{children}</div>
    </details>
  );
}

export function DashboardTab({
  students,
  totalStudentsUnfiltered,
  roleCols,
  skillMatrix,
  tierPercents,
  identifiedQuestions,
  masterySource,
  thresholds,
  onUpdateThresholds,
  insights,
  onSaveInsight,
  openSections,
  onToggleSection,
  onGoToUpload,
  onOpenBreakdown,
  titleOverride,
  subtitleOverride,
  visibleSections,
}: DashboardTabProps) {
  const visibleSectionSet = useMemo(
    () => (visibleSections ? new Set(visibleSections) : null),
    [visibleSections],
  );
  const [slopeAgg, setSlopeAgg] = useState<'mean' | 'median'>('mean');
  const [selectedBand, setSelectedBand] = useState<number | null>(null);
  const [selectedDendroIds, setSelectedDendroIds] = useState<Set<string>>(new Set());

  const stats = useMemo(() => {
    const skillMeans = SKILLS.map((_, j) => {
      const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
      return vals.length ? mean(vals) : null;
    });
    const skillStats = SKILLS.map((name, j) => {
      const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
      const m = vals.length ? mean(vals) ?? 0 : 0;
      const med = vals.length ? median(vals) ?? 0 : 0;
      const sd = vals.length ? stdDev(vals) : 0;
      const masteryPct = vals.length ? (vals.filter((v) => v >= thresholds.masteryThreshold).length / vals.length) * 100 : 0;
      const belowPct = vals.length ? (vals.filter((v) => v < thresholds.benchmark).length / vals.length) * 100 : 0;
      return { name, idx: j, n: vals.length, mean: m, median: med, sd, masteryPct, belowPct };
    });

    const rankedSkills = [...skillStats].sort((a, b) => b.mean - a.mean);
    const totalPcts = students.map((row) => computeStudentTotalPercent(row, identifiedQuestions));
    const validTotalPcts = totalPcts.filter((v): v is number => v !== null);
    const rawTotals = roleCols.total >= 0
      ? students
          .map((row) => parseFloat(String(row[roleCols.total] ?? '')))
          .filter((v) => !Number.isNaN(v))
      : [];

    const schools = computeSchoolAggregates(students, roleCols, skillMatrix, identifiedQuestions, thresholds.benchmark);
    const corr = computeSkillCorrelations(skillMatrix);
    const outperf = computeOutperformingMiddleSchools(schools, thresholds.outperformMargin);
    const qDiscrim = computeQuestionDiscrimination(students, identifiedQuestions);

    // City / District / State distribution
    const locCol = roleCols.district >= 0 ? roleCols.district : roleCols.state >= 0 ? roleCols.state : roleCols.school;
    const locMap = new Map<string, number>();
    students.forEach((row) => {
      const v = locCol >= 0 ? String(row[locCol] ?? '').trim() || '#NA' : '#NA';
      locMap.set(v, (locMap.get(v) ?? 0) + 1);
    });
    const locSlices = [...locMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({ label, value, color: CHART_COLORS[i % CHART_COLORS.length] }));

    // Achievement breakdown
    const achMap = new Map<string, number>();
    if (roleCols.achievement >= 0) {
      students.forEach((row) => {
        const v = String(row[roleCols.achievement] ?? '').trim() || '#NA';
        achMap.set(v, (achMap.get(v) ?? 0) + 1);
      });
    }

    // Tier means per skill
    const tierMeans: Record<TierName, (number | null)[]> = {
      Easy: SKILLS.map((_, j) => mean(tierPercents.map((t) => t.Easy[j]).filter((v): v is number => v !== null))),
      Medium: SKILLS.map((_, j) => mean(tierPercents.map((t) => t.Medium[j]).filter((v): v is number => v !== null))),
      Hard: SKILLS.map((_, j) => mean(tierPercents.map((t) => t.Hard[j]).filter((v): v is number => v !== null))),
    };

    // Breadth buckets
    const breadth = Array.from({ length: SKILLS.length + 1 }, () => [] as number[]);
    students.forEach((_, i) => {
      const tp = totalPcts[i];
      if (tp === null) return;
      const countM = (skillMatrix[i] ?? []).filter(
        (v) => v !== null && v !== undefined && v >= thresholds.masteryThreshold,
      ).length;
      breadth[countM].push(tp);
    });

    // Students needing support
    const supportRoster = students
      .map((row, i) => {
        const vals = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
        const avg = vals.length ? mean(vals) : null;
        const belowSkills = (skillMatrix[i] ?? [])
          .map((v, j) => (v !== null && v !== undefined && v < thresholds.benchmark ? SKILLS[j] : null))
          .filter((s): s is (typeof SKILLS)[number] => s !== null);
        return {
          username: roleCols.username >= 0 ? String(row[roleCols.username] ?? '').trim() || '(blank)' : `Student ${i + 1}`,
          school: schoolLabel(row, roleCols.school),
          std: roleCols.standard >= 0 ? String(row[roleCols.standard] ?? '').trim() || '#NA' : '—',
          avg,
          totalPct: totalPcts[i],
          belowCount: belowSkills.length,
          belowSkills,
        };
      })
      .filter((s) => s.avg !== null && (s.avg < thresholds.benchmark || s.belowCount >= 2))
      .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0));

    // Clustering
    const { groups: autoClusters } = computeClusterGroups(schools, thresholds);
    const dendrogramRoot = buildSchoolDendrogram(schools, thresholds.schoolClusterMetric, thresholds.masteryThreshold);
    if (dendrogramRoot) {
      const skillMap: Record<string, (number | null)[]> = {};
      const cntMap: Record<string, number> = {};
      schools.forEach((s) => {
        skillMap[s.name] = s.skillMeans;
        cntMap[s.name] = s.count;
      });
      annotateDendrogramNode(dendrogramRoot, skillMap, cntMap);
    }

    // 10-band progression
    const bandBuckets = Array.from({ length: 10 }, () => [] as number[]);
    const bandSkillBuckets: number[][][] = Array.from({ length: 10 }, () =>
      Array.from({ length: SKILLS.length }, () => [] as number[]),
    );
    students.forEach((_, i) => {
      const tp = totalPcts[i];
      if (tp === null) return;
      const b = abilityBandIndex(tp);
      const valid = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
      const m = mean(valid);
      if (m !== null) bandBuckets[b].push(m);
      SKILLS.forEach((__, j) => {
        const sv = skillMatrix[i]?.[j];
        if (sv !== null && sv !== undefined) bandSkillBuckets[b][j].push(sv);
      });
    });

    return {
      skillMeans,
      skillStats,
      rankedSkills,
      totalPcts,
      validTotalPcts,
      rawTotals,
      schools,
      corr,
      outperf,
      qDiscrim,
      locSlices,
      achMap,
      tierMeans,
      breadth,
      supportRoster,
      autoClusters,
      dendrogramRoot,
      bandBuckets,
      bandSkillBuckets,
    };
  }, [students, roleCols, skillMatrix, tierPercents, identifiedQuestions, thresholds]);

  if (students.length === 0 || identifiedQuestions.length === 0) {
    return (
      <div className="rounded border border-hairline bg-panel p-10 text-center">
        <h1 className="font-serif text-2xl font-medium text-ink">No dataset ready yet</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          Upload raw scores and a Q-matrix on Data Upload to view the dashboard.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 rounded bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
        >
          Go to Data Upload
        </button>
      </div>
    );
  }

  const cohortSkillMean = mean(stats.skillMeans.filter((v): v is number => v !== null)) ?? 0;
  const weakest = stats.rankedSkills[stats.rankedSkills.length - 1];
  const strongest = stats.rankedSkills[0];
  const totalMeanPct = mean(stats.validTotalPcts) ?? 0;
  const totalMedPct = median(stats.validTotalPcts) ?? 0;
  const totalModePct = mode(stats.validTotalPcts) ?? 0;
  const totalSdPct = stdDev(stats.validTotalPcts);

  const toggleDendroNode = (id: string) => {
    setSelectedDendroIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeClusters =
    thresholds.schoolClusterMode === 'manual' && selectedDendroIds.size > 0
      ? computeManualClusters(stats.dendrogramRoot as DendrogramNode | null, selectedDendroIds).map((names) =>
          stats.schools.filter((s) => names.includes(s.name)),
        )
      : stats.autoClusters;

  const slopeBands = stats.bandBuckets.map((arr, i) => ({
    label: `${i * 10}–${i === 9 ? 100 : i * 10 + 9}`,
    value: arr.length ? (slopeAgg === 'mean' ? mean(arr) : median(arr)) : null,
    count: arr.length,
  }));

  const makeInsightGetter = (key: string): (() => SectionInsightData) => () => {
    if (key === 'overview') {
      return {
        stats: [
          { label: 'Students', value: String(students.length) },
          { label: 'Schools', value: String(stats.schools.length) },
          { label: 'Questions', value: String(identifiedQuestions.length) },
          { label: 'Source', value: masterySource === 'cdm' ? 'CDM DINA' : 'Bebras scoring' },
        ],
        tables: [
          {
            headers: ['Location', 'Students'],
            rows: stats.locSlices.slice(0, 8).map((s) => [s.label, String(s.value)]),
          },
        ],
        notes: [`Filtered cohort shows ${students.length} of ${totalStudentsUnfiltered} students.`],
      };
    }
    if (key === 'overall') {
      return {
        stats: [
          { label: 'Mean normalized total', value: `${totalMeanPct.toFixed(1)}%` },
          { label: 'Median total', value: `${totalMedPct.toFixed(1)}%` },
          { label: 'SD total', value: `${totalSdPct.toFixed(1)}` },
          { label: 'Overall skill mean', value: `${cohortSkillMean.toFixed(1)}%` },
        ],
        tables: [],
        notes: ['Total % is bonus-free and normalized across matched Easy/Medium/Hard items.'],
      };
    }
    if (key === 'skills') {
      return {
        stats: [
          { label: 'Strongest skill', value: `${strongest.name} (${strongest.mean.toFixed(1)}%)` },
          { label: 'Weakest skill', value: `${weakest.name} (${weakest.mean.toFixed(1)}%)` },
        ],
        tables: [
          {
            headers: ['Skill', 'Mean %', 'Median %', 'Mastery %'],
            rows: stats.rankedSkills.map((s) => [s.name, `${s.mean.toFixed(1)}%`, `${s.median.toFixed(1)}%`, `${s.masteryPct.toFixed(1)}%`]),
          },
        ],
        notes: [],
      };
    }
    if (key === 'mastery') {
      return {
        stats: [{ label: 'Mastery threshold', value: `${thresholds.masteryThreshold}%` }],
        tables: [
          {
            headers: ['Skill', 'Mean %', '% Mastered'],
            rows: stats.skillStats.map((s) => [s.name, `${s.mean.toFixed(1)}%`, `${s.masteryPct.toFixed(1)}%`]),
          },
        ],
        notes: [],
      };
    }
    if (key === 'support') {
      return {
        stats: [
          { label: 'Benchmark', value: `${thresholds.benchmark}%` },
          { label: 'Students flagged', value: String(stats.supportRoster.length) },
        ],
        tables: [
          {
            headers: ['Username', 'School', 'Mean %'],
            rows: stats.supportRoster.slice(0, 10).map((s) => [s.username, s.school, `${(s.avg ?? 0).toFixed(1)}%`]),
          },
        ],
        notes: [],
      };
    }
    if (key === 'schools') {
      return {
        stats: [{ label: 'Schools', value: String(stats.schools.length) }],
        tables: [
          {
            headers: ['School', 'Students', 'Mean %', `< ${thresholds.benchmark}%`],
            rows: stats.schools.slice(0, 12).map((s) => [
              s.name,
              String(s.count),
              `${(s.overallMean ?? 0).toFixed(1)}%`,
              `${s.belowBenchmarkPct.toFixed(1)}%`,
            ]),
          },
        ],
        notes: [],
      };
    }
    return {
      stats: [
        { label: 'Cohort mean', value: `${cohortSkillMean.toFixed(1)}%` },
        { label: 'Schools', value: String(stats.schools.length) },
      ],
      tables: [
        {
          headers: ['Skill', 'Mean %'],
          rows: stats.rankedSkills.map((s) => [s.name, `${s.mean.toFixed(1)}%`]),
        },
      ],
      notes: [`Section: ${key}`],
    };
  };

  return (
    <SectionVisibilityContext.Provider value={visibleSectionSet}>
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            {titleOverride ?? 'Cohort Overview'}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {subtitleOverride ?? 'Review overall performance, skills, difficulty tiers, and support needs.'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 text-right">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Skill Mean</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-ink">{cohortSkillMean.toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Total Score</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-ink">{totalMeanPct.toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-soft">Need Support</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-rust">{stats.supportRoster.length}</div>
          </div>
        </div>
      </div>

      {/* 2x2 vertically scrollable tiles */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
      {/* 00 Data overview */}
      <SectionCard
        sectionKey="overview"
        number="00"
        title="Data overview"
        metric={String(students.length)}
        metricLabel={`students · ${stats.schools.length} schools`}
        headline={`${stats.locSlices.length} regions · ${identifiedQuestions.length} matched questions`}
        band="descriptive"
        open={openSections.overview ?? false}
        onToggle={(next) => onToggleSection('overview', next)}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Student distribution by {roleCols.district >= 0 ? 'district' : roleCols.state >= 0 ? 'state' : 'school'}
            </h3>
            <PieChartSvg slices={stats.locSlices} ariaLabel="Regional student distribution" />
          </div>
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Question count by skill & tier
            </h3>
            <DataTable
              compact
              headers={['Skill', ...TIER_ORDER, 'Total']}
              rows={SKILLS.map((skill, j) => {
                const counts = TIER_ORDER.map(
                  (t) => identifiedQuestions.filter((q) => q.tier === t && q.vector[j] === 1).length,
                );
                return [skill, ...counts, counts.reduce((a, b) => a + b, 0)];
              })}
              filename="skill_tier_question_matrix.csv"
            />
          </div>
        </div>
        <AiInsightBlock
          sectionKey="overview"
          sectionTitle="Data overview"
          category="descriptive"
          insight={insights.overview}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('overview')}
        />
      </SectionCard>

      {/* 01 Overall performance */}
      <SectionCard
        sectionKey="overall"
        number="01"
        title="Overall performance"
        metric={`${totalMeanPct.toFixed(1)}%`}
        metricLabel={`median ${totalMedPct.toFixed(1)}%`}
        metricTone="accent"
        headline={`Bonus-free normalized total (SD ${totalSdPct.toFixed(1)})`}
        band="descriptive"
        open={openSections.overall ?? false}
        onToggle={(next) => onToggleSection('overall', next)}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Mean (normalized)', val: `${totalMeanPct.toFixed(1)}%`, sub: 'Bonus-free 0–100 scale' },
            { label: 'Median (normalized)', val: `${totalMedPct.toFixed(1)}%`, sub: `Mode: ${totalModePct.toFixed(0)}%` },
            { label: 'Std. deviation', val: `${totalSdPct.toFixed(1)}`, sub: 'Spread in percentage pts' },
            {
              label: 'Raw total mean',
              val: stats.rawTotals.length ? (mean(stats.rawTotals) ?? 0).toFixed(1) : '—',
              sub: stats.rawTotals.length ? `n=${stats.rawTotals.length} rows` : 'No total column',
            },
          ].map((k) => (
            <div key={k.label} className="rounded border border-hairline bg-canvas p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">{k.label}</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{k.val}</div>
              <div className="mt-0.5 text-[11px] text-ink-soft">{k.sub}</div>
            </div>
          ))}
        </div>

        {stats.achMap.size > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">Achievement breakdown</h3>
            <SimpleBarChartSvg
              items={[...stats.achMap.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([label, val]) => ({ label, value: (val / students.length) * 100 }))}
              ariaLabel="Achievement breakdown"
            />
          </div>
        )}
        <AiInsightBlock
          sectionKey="overall"
          sectionTitle="Overall performance"
          category="descriptive"
          insight={insights.overall}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('overall')}
        />
      </SectionCard>

      {/* 02 Skill strengths & weaknesses */}
      <SectionCard
        sectionKey="skills"
        number="02"
        title="Skill strengths & weaknesses"
        metric={`${strongest.mean.toFixed(1)}%`}
        metricLabel={strongest.name}
        metricTone="accent"
        headline={`Weakest: ${weakest.name} (${weakest.mean.toFixed(1)}%)`}
        band="descriptive"
        open={openSections.skills ?? false}
        onToggle={(next) => onToggleSection('skills', next)}
      >
        <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.95fr)_minmax(420px,1.25fr)]">
          <RadarChartSvg
            series={[
              {
                label: masterySource === 'cdm' ? 'CDM Mastery %' : 'Cohort Mean %',
                values: stats.skillMeans,
                color: 'var(--color-accent)',
              },
            ]}
          />
          <DataTable
            compact
            headers={['#', 'Skill', 'Mean', 'Med', 'SD', `<${thresholds.benchmark}%`]}
            rows={stats.rankedSkills.map((s, i) => [
              i + 1,
              s.name,
              `${s.mean.toFixed(1)}%`,
              `${s.median.toFixed(1)}%`,
              s.sd.toFixed(1),
              `${s.belowPct.toFixed(0)}%`,
            ])}
            filename="skill_rankings.csv"
          />
        </div>
        <AiInsightBlock
          sectionKey="skills"
          sectionTitle="Skill strengths & weaknesses"
          category="descriptive"
          insight={insights.skills}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('skills')}
        />
      </SectionCard>

      {/* 03 Performance by tier */}
      <SectionCard
        sectionKey="tier"
        number="03"
        title="Performance by tier"
        metric="3 tiers"
        metricLabel="Easy · Medium · Hard"
        headline="Easy, Medium, and Hard difficulty performance"
        band="descriptive"
        open={openSections.tier ?? false}
        onToggle={(next) => onToggleSection('tier', next)}
      >
        <div className="grid gap-4 md:grid-cols-3">
          {TIER_ORDER.map((tier) => {
            const vals = stats.tierMeans[tier].filter((v): v is number => v !== null);
            const avg = mean(vals) ?? 0;
            const qs = identifiedQuestions.filter((q) => q.tier === tier).length;
            return (
              <div key={tier} className="rounded border border-hairline bg-canvas p-3.5">
                <div className="flex items-center justify-between text-xs text-ink-soft">
                  <span className="font-semibold text-ink">{tier} tier</span>
                  <span className="font-mono">{qs} items</span>
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">{avg.toFixed(1)}%</div>
              </div>
            );
          })}
        </div>

        <div className="mt-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Skill mean % by tier
          </h3>
          <DataTable
            compact
            headers={['Skill', 'Easy %', 'Medium %', 'Hard %', 'Easy → Hard']}
            rows={SKILLS.map((name, j) => {
              const e = stats.tierMeans.Easy[j];
              const m = stats.tierMeans.Medium[j];
              const h = stats.tierMeans.Hard[j];
              const delta = e !== null && h !== null ? h - e : null;
              return [
                name,
                e !== null ? `${e.toFixed(1)}%` : '—',
                m !== null ? `${m.toFixed(1)}%` : '—',
                h !== null ? `${h.toFixed(1)}%` : '—',
                delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}` : '—',
              ];
            })}
            cellStyle={(_, cIdx, val) => {
              if (cIdx >= 1 && cIdx <= 3) {
                const n = parseFloat(val);
                return Number.isNaN(n) ? undefined : heatBg(n);
              }
              return undefined;
            }}
            filename="skill_by_tier.csv"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                10-band progression slope (click a node)
              </h3>
              <div className="inline-flex rounded border border-hairline bg-canvas text-xs">
                <button
                  type="button"
                  onClick={() => setSlopeAgg('mean')}
                  className={`px-2 py-0.5 ${slopeAgg === 'mean' ? 'bg-accent text-white' : 'text-ink-soft'}`}
                >
                  Mean
                </button>
                <button
                  type="button"
                  onClick={() => setSlopeAgg('median')}
                  className={`px-2 py-0.5 ${slopeAgg === 'median' ? 'bg-accent text-white' : 'text-ink-soft'}`}
                >
                  Median
                </button>
              </div>
            </div>
            <SlopeChartSvg bands={slopeBands} selectedBand={selectedBand} onSelectBand={setSelectedBand} />
          </div>
          <div className="rounded border border-hairline bg-canvas p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              {selectedBand !== null ? `Skill share for band ${slopeBands[selectedBand]?.label}%` : 'Click any slope point'}
            </h3>
            {selectedBand !== null ? (
              <PieChartSvg
                slices={SKILLS.map((name, j) => ({
                  label: name,
                  value: Math.round((mean(stats.bandSkillBuckets[selectedBand][j]) ?? 0) * 10) / 10,
                }))}
                ariaLabel="Selected band skill breakdown"
              />
            ) : (
              <p className="py-8 text-xs text-ink-soft">
                Select any dot on the 10-band slope chart to inspect how each computational thinking skill contributes at that ability band.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Decile distribution (Easy tier %)
          </h3>
          <DataTable
            compact
            headers={['Skill', ...DECILE_LABELS]}
            rows={SKILLS.map((name, j) => {
              const vals = tierPercents.map((t) => t.Easy[j]).filter((v): v is number => v !== null);
              const bins = new Array<number>(10).fill(0);
              vals.forEach((v) => bins[decileBinIndex(v)]++);
              return [name, ...bins.map((c) => (vals.length ? `${((c / vals.length) * 100).toFixed(0)}%` : '0%'))];
            })}
            filename="decile_easy_tier.csv"
          />
        </div>

        <div className="mt-6">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Question discrimination (top 27% vs bottom 27%)
          </h3>
          <DataTable
            compact
            headers={['Question', 'Tier', 'Mean %', 'Bottom 27% Med', 'Top 27% Med', 'Discrim Gap']}
            rows={stats.qDiscrim.map((d) => [
              d.q.name,
              d.q.tier ?? '—',
              d.meanPct !== null ? `${d.meanPct.toFixed(1)}%` : '—',
              d.botMed !== null ? `${d.botMed.toFixed(0)}%` : '—',
              d.topMed !== null ? `${d.topMed.toFixed(0)}%` : '—',
              d.discrim !== null ? `${d.discrim.toFixed(1)}` : '—',
            ])}
            filename="question_discrimination.csv"
          />
        </div>

        <AiInsightBlock
          sectionKey="tier"
          sectionTitle="Performance by tier"
          category="descriptive"
          insight={insights.tier}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('tier')}
        />
      </SectionCard>

      {/* 08 Mastery Overview */}
      <SectionCard
        sectionKey="mastery"
        number="08"
        title="Mastery Overview"
        metric={`${thresholds.masteryThreshold}%`}
        metricLabel="cutoff"
        headline={`Students at or above ${thresholds.masteryThreshold}% mastery`}
        band="descriptive"
        open={openSections.mastery ?? false}
        onToggle={(next) => onToggleSection('mastery', next)}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
          <label htmlFor="inlineMasteryThr" className="font-medium text-ink">
            Mastery threshold (%)
          </label>
          <input
            id="inlineMasteryThr"
            type="number"
            min={0}
            max={100}
            value={thresholds.masteryThreshold}
            onChange={(e) => onUpdateThresholds({ masteryThreshold: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
            className="w-20 rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
          />
        </div>
        <BulletChartSvg
          rows={stats.skillStats.map((s) => ({
            label: s.name,
            value: s.mean,
            masteryPct: s.masteryPct,
          }))}
          threshold={thresholds.masteryThreshold}
        />
        <AiInsightBlock
          sectionKey="mastery"
          sectionTitle="Mastery Overview"
          category="descriptive"
          insight={insights.mastery}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('mastery')}
        />
      </SectionCard>

      {/* 05 Learning patterns */}
      <SectionCard
        sectionKey="patterns"
        number="05"
        title="Learning patterns"
        metric={`≥ ${thresholds.skillClusterThreshold.toFixed(2)}`}
        metricLabel="corr. cutoff"
        headline={`Skill correlations (|r| ≥ ${thresholds.skillClusterThreshold.toFixed(2)}) and bright-spot schools`}
        band="diagnostic"
        open={openSections.patterns ?? false}
        onToggle={(next) => onToggleSection('patterns', next)}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Skill correlation matrix (Pearson r)
            </h3>
            <DataTable
              compact
              headers={['Skill', ...SKILLS.map((s) => s.split(' ')[0])]}
              rows={SKILLS.map((name, i) => [
                name,
                ...SKILLS.map((__, j) => (stats.corr[i][j] !== null ? stats.corr[i][j]!.toFixed(2) : '—')),
              ])}
              cellStyle={(_, cIdx, val) => (cIdx > 0 ? corrBg(parseFloat(val)) : undefined)}
              filename="skill_correlations.csv"
            />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-ink-soft">Skill network graph</span>
              <label className="flex items-center gap-1.5 text-ink-soft">
                r ≥
                <input
                  type="number"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={thresholds.skillClusterThreshold}
                  onChange={(e) =>
                    onUpdateThresholds({ skillClusterThreshold: Math.max(0.1, Math.min(0.95, Number(e.target.value) || 0.5)) })
                  }
                  className="w-16 rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-ink"
                />
              </label>
            </div>
            <NetworkGraphSvg
              nodes={[...SKILLS]}
              edges={SKILLS.flatMap((_, i) =>
                SKILLS.slice(i + 1)
                  .map((__, off) => {
                    const j = i + 1 + off;
                    const w = stats.corr[i][j];
                    return w !== null && Math.abs(w) >= thresholds.skillClusterThreshold
                      ? { a: i, b: j, weight: w }
                      : null;
                  })
                  .filter((e): e is { a: number; b: number; weight: number } => e !== null),
              )}
            />
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Total score by mastered skill breadth
            </h3>
            <SimpleBarChartSvg
              items={stats.breadth
                .map((arr, k) => ({ label: `${k} skill${k === 1 ? '' : 's'}`, value: mean(arr) ?? 0, n: arr.length }))
                .filter((x) => x.n > 0)}
              ariaLabel="Skill breadth score chart"
            />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Middle-third schools scatter (highlighted band)
            </h3>
            <ScatterChartSvg
              points={stats.schools
                .filter((s) => s.totalMean !== null && s.overallMean !== null)
                .map((s) => ({
                  label: s.name,
                  x: s.totalMean!,
                  y: s.overallMean!,
                  highlight: stats.outperf.rows.some((r) => r.name === s.name),
                }))}
              xLabel="School Mean Total %"
              yLabel="School Mean Skill %"
              meanLineY={cohortSkillMean}
              cutLowX={stats.outperf.cutLow}
              cutHighX={stats.outperf.cutHigh}
            />
          </div>
        </div>

        <AiInsightBlock
          sectionKey="patterns"
          sectionTitle="Learning patterns"
          category="diagnostic"
          insight={insights.patterns}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('patterns')}
        />
      </SectionCard>

      {/* 07 Cluster analysis */}
      <SectionCard
        sectionKey="clusters"
        number="07"
        title="Cluster analysis"
        metric={String(activeClusters.length)}
        metricLabel={`cluster${activeClusters.length === 1 ? '' : 's'}`}
        headline={`${thresholds.schoolClusterMetric} distance (${thresholds.schoolClusterMode} mode)`}
        band="diagnostic"
        open={openSections.clusters ?? false}
        onToggle={(next) => onToggleSection('clusters', next)}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-ink">
            Metric
            <select
              value={thresholds.schoolClusterMetric}
              onChange={(e) => onUpdateThresholds({ schoolClusterMetric: e.target.value as SchoolClusterMetric })}
              className="rounded border border-hairline bg-canvas px-2 py-1 text-ink"
            >
              <option value="pct">Avg absolute % diff</option>
              <option value="euclidean">Euclidean distance</option>
              <option value="hamming">Hamming (mastery binary)</option>
            </select>
          </label>
          <div className="inline-flex rounded border border-hairline bg-canvas">
            <button
              type="button"
              onClick={() => onUpdateThresholds({ schoolClusterMode: 'auto' })}
              className={`px-2.5 py-1 ${thresholds.schoolClusterMode === 'auto' ? 'bg-accent text-white' : 'text-ink-soft'}`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => onUpdateThresholds({ schoolClusterMode: 'manual' })}
              className={`px-2.5 py-1 ${thresholds.schoolClusterMode === 'manual' ? 'bg-accent text-white' : 'text-ink-soft'}`}
            >
              Manual tree select
            </button>
          </div>
          {thresholds.schoolClusterMode === 'manual' && selectedDendroIds.size > 0 && (
            <button
              type="button"
              onClick={() => setSelectedDendroIds(new Set())}
              className="text-accent underline"
            >
              Clear selection ({selectedDendroIds.size})
            </button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded border border-hairline bg-canvas p-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Hierarchical dendrogram (click nodes to select)
            </h3>
            <DendrogramSvg
              root={stats.dendrogramRoot}
              selectedIds={selectedDendroIds}
              onToggleNode={(id) => {
                if (thresholds.schoolClusterMode !== 'manual') {
                  onUpdateThresholds({ schoolClusterMode: 'manual' });
                }
                toggleDendroNode(id);
              }}
            />
          </div>
          <div>
            <DataTable
              headers={['Cluster', 'Schools', 'Students', 'Mean %']}
              rows={activeClusters.map((group, idx) => [
                `C${idx + 1}`,
                group.map((s) => s.name).join(', '),
                group.reduce((a, b) => a + b.count, 0),
                `${(mean(group.map((s) => s.overallMean).filter((v): v is number => v !== null)) ?? 0).toFixed(1)}%`,
              ])}
              filename="school_clusters.csv"
            />
          </div>
        </div>

        {activeClusters.length > 0 && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeClusters.slice(0, 6).map((group, idx) => {
              const profile = SKILLS.map((_, j) =>
                mean(group.map((s) => s.skillMeans[j]).filter((v): v is number => v !== null)),
              );
              return (
                <div key={idx} className="rounded border border-hairline bg-canvas p-3">
                  <div className="mb-1 text-xs font-semibold text-ink">
                    Cluster C{idx + 1} · {group.length} school{group.length > 1 ? 's' : ''}
                  </div>
                  <RadarChartSvg
                    size={220}
                    series={[{ label: `C${idx + 1}`, values: profile, color: CHART_COLORS[idx % CHART_COLORS.length] }]}
                  />
                </div>
              );
            })}
          </div>
        )}

        <AiInsightBlock
          sectionKey="clusters"
          sectionTitle="Cluster analysis"
          category="diagnostic"
          insight={insights.clusters}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('clusters')}
        />
      </SectionCard>

      {/* 04 Students needing support */}
      <SectionCard
        sectionKey="support"
        number="04"
        title="Students needing support"
        metric={String(stats.supportRoster.length)}
        metricLabel={`of ${students.length} students`}
        metricTone="rust"
        headline={`Students below ${thresholds.benchmark}% benchmark`}
        band="prescriptive"
        open={openSections.support ?? false}
        onToggle={(next) => onToggleSection('support', next)}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
          <label htmlFor="inlineBench" className="font-medium text-ink">
            Support benchmark (%)
          </label>
          <input
            id="inlineBench"
            type="number"
            min={0}
            max={100}
            value={thresholds.benchmark}
            onChange={(e) => onUpdateThresholds({ benchmark: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
            className="w-20 rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
          />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <StackedBarChartSvg
            items={SKILLS.map((name, j) => {
              const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
              const below = vals.filter((v) => v < thresholds.benchmark).length;
              return { label: name, below, atOrAbove: vals.length - below };
            })}
          />
          <DataTable
            headers={['Username', 'School', 'Std', 'Skill Avg %', 'Low Skills']}
            rows={stats.supportRoster.map((s) => [
              s.username,
              s.school,
              s.std,
              s.avg !== null ? `${s.avg.toFixed(1)}%` : '—',
              s.belowCount,
            ])}
            filename="students_needing_support.csv"
          />
        </div>
        <AiInsightBlock
          sectionKey="support"
          sectionTitle="Students needing support"
          category="prescriptive"
          insight={insights.support}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('support')}
        />
      </SectionCard>

      {/* 06 School-level performance */}
      <SectionCard
        sectionKey="schools"
        number="06"
        title="School-level performance"
        metric={String(stats.schools.length)}
        metricLabel="schools"
        headline={`Top: ${stats.schools[0]?.name ?? '—'}`}
        band="prescriptive"
        open={openSections.schools ?? false}
        onToggle={(next) => onToggleSection('schools', next)}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <SimpleBarChartSvg
            items={stats.schools.slice(0, 15).map((s) => ({
              label: s.name,
              value: s.overallMean ?? 0,
              color: (s.overallMean ?? 0) < thresholds.benchmark ? 'var(--color-rust)' : 'var(--color-accent)',
            }))}
            ariaLabel="School ranking bar chart"
          />
          <DataTable
            headers={['School', 'Students', 'Mean %', 'Total %', `< ${thresholds.benchmark}%`]}
            rows={stats.schools.map((s) => [
              s.name,
              s.count,
              s.overallMean !== null ? `${s.overallMean.toFixed(1)}%` : '—',
              s.totalMean !== null ? `${s.totalMean.toFixed(1)}%` : '—',
              `${s.belowBenchmarkPct.toFixed(1)}%`,
            ])}
            filename="school_summary.csv"
          />
        </div>

        <div className="mt-6">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            School × skill heatmap
          </h3>
          <DataTable
            compact
            headers={['School', ...SKILLS.map((s) => s.split(' ')[0])]}
            rows={stats.schools.map((s) => [
              s.name,
              ...s.skillMeans.map((v) => (v !== null ? `${v.toFixed(0)}%` : '—')),
            ])}
            cellStyle={(_, cIdx, val) => (cIdx > 0 ? heatBg(parseFloat(val)) : undefined)}
            filename="school_skill_heatmap.csv"
          />
        </div>

        <AiInsightBlock
          sectionKey="schools"
          sectionTitle="School-level performance"
          category="prescriptive"
          insight={insights.schools}
          onSaveInsight={onSaveInsight}
          getData={makeInsightGetter('schools')}
        />
      </SectionCard>

      {/* 09 Performance by dimension */}
      <SectionCard
        sectionKey="dimensions"
        number="09"
        title="Subgroup breakdowns"
        metric="5 views"
        metricLabel="Category · Lang · Gender · Skill · Geo"
        headline="Open subgroup views across all five dimensions"
        band="diagnostic"
        open={openSections.dimensions ?? false}
        onToggle={(next) => onToggleSection('dimensions', next)}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(['category', 'language', 'gender', 'skill', 'geography'] as BreakdownDimension[]).map((dim) => {
            if (dim === 'skill') {
              const spread = strongest && weakest ? strongest.mean - weakest.mean : 0;
              return (
                <button
                  key={dim}
                  type="button"
                  onClick={() => onOpenBreakdown('skill')}
                  className="rounded border border-hairline bg-canvas p-3.5 text-left transition-colors hover:border-accent"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Skill</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                    {spread.toFixed(1)} pts
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-soft">
                    {strongest.name} vs {weakest.name}
                  </div>
                </button>
              );
            }
            const res = computeDimensionBreakdown(
              students,
              skillMatrix,
              identifiedQuestions,
              roleCols,
              dim,
              thresholds.benchmark,
              thresholds.masteryThreshold,
              'state',
            );
            const title = dim === 'category' ? 'Category' : dim === 'language' ? 'Language' : dim === 'gender' ? 'Gender' : 'Geography';
            return (
              <button
                key={dim}
                type="button"
                onClick={() => onOpenBreakdown(dim)}
                className="rounded border border-hairline bg-canvas p-3.5 text-left transition-colors hover:border-accent"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{title}</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                  {res.groups.length === 0
                    ? 'Unmapped'
                    : res.spreadPts !== null
                      ? `${res.spreadPts.toFixed(1)} pts`
                      : `${(res.groups[0]?.overallSkillMean ?? 0).toFixed(1)}%`}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-ink-soft">
                  {res.groups.length === 0
                    ? 'Map in Processing Log'
                    : res.leader
                      ? `${res.leader.name} leads · ${res.groups.length} groups`
                      : `${res.groups.length} group`}
                </div>
              </button>
            );
          })}
        </div>
      </SectionCard>
      </div>
    </div>
    </SectionVisibilityContext.Provider>
  );
}
