import { createContext, useContext, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  CHART_COLORS,
  DECILE_LABELS,
  SKILLS,
  TIER_ORDER,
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
} from '../lib/parser';
import {
  mean,
  median,
  mode,
  stdDev,
} from '../lib/stats';
import {
  computeClusterGroups,
  computeOutperformingMiddleSchools,
  computeQuestionDiscrimination,
  computeSchoolAggregates,
  computeSkillCorrelations,
} from '../lib/recommendations';
import {
  computeSkillMasteryInsights,
  computeSkillTransitionNetwork,
  computeStudentSupportAnalysis,
  getMasterySourceLabel,
} from '../lib/skillInsights';
import { DataTable } from './DataTable';
import {
  BulletChartSvg,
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
  const [skillWebMode, setSkillWebMode] = useState<'masteryPct' | 'mean'>('masteryPct');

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

    // Skill-wise mastery insights (strictly against masteryThreshold)
    const masteryInsights = computeSkillMasteryInsights(
      skillMatrix,
      thresholds.masteryThreshold,
      masterySource,
    );

    // Cross-sectional conditional mastery transition network (TNA)
    const transitionNet = computeSkillTransitionNetwork(
      skillMatrix,
      thresholds.masteryThreshold,
    );

    // Students needing support (explicit low skills vs masteryThreshold + missing tracking)
    const supportAnalysis = computeStudentSupportAnalysis(
      students,
      roleCols,
      skillMatrix,
      totalPcts,
      thresholds.masteryThreshold,
      thresholds.benchmark,
      masterySource,
    );
    const supportRoster = supportAnalysis.roster;

    // Clustering (automatic agglomerative clustering — tree UI removed)
    const { groups: autoClusters } = computeClusterGroups(schools, thresholds);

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
      masteryInsights,
      transitionNet,
      supportAnalysis,
      supportRoster,
      autoClusters,
      bandBuckets,
      bandSkillBuckets,
    };
  }, [students, roleCols, skillMatrix, tierPercents, identifiedQuestions, thresholds, masterySource]);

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

  const activeClusters = stats.autoClusters;
  const activeSourceLabel = getMasterySourceLabel(masterySource);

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
          { label: 'Highest mean skill', value: `${strongest.name} (${strongest.mean.toFixed(1)}%)` },
          { label: 'Lowest mean skill', value: `${weakest.name} (${weakest.mean.toFixed(1)}%)` },
          { label: 'Mastery threshold', value: `${thresholds.masteryThreshold}%` },
          { label: 'Source', value: activeSourceLabel },
        ],
        tables: [
          {
            headers: ['Skill', 'Mean %', 'Median %', `% ≥${thresholds.masteryThreshold}%`],
            rows: stats.rankedSkills.map((s) => [s.name, `${s.mean.toFixed(1)}%`, `${s.median.toFixed(1)}%`, `${s.masteryPct.toFixed(1)}%`]),
          },
        ],
        notes: [`Skill web view: ${skillWebMode === 'masteryPct' ? `% meeting mastery threshold (≥${thresholds.masteryThreshold}%)` : `mean ${activeSourceLabel}`}.`],
      };
    }
    if (key === 'mastery') {
      return {
        stats: [
          { label: 'Mastery threshold', value: `${thresholds.masteryThreshold}%` },
          { label: 'Source', value: activeSourceLabel },
        ],
        tables: [
          {
            headers: ['Skill', 'Observed', `% ≥${thresholds.masteryThreshold}%`, `% <${thresholds.masteryThreshold}%`, 'Status'],
            rows: stats.masteryInsights.map((s) => [
              s.skill,
              String(s.observedCount),
              s.metPct !== null ? `${s.metPct.toFixed(1)}%` : '—',
              s.belowPct !== null ? `${s.belowPct.toFixed(1)}%` : '—',
              s.status,
            ]),
          },
        ],
        notes: ['Percentages exclude missing skill observations.'],
      };
    }
    if (key === 'support') {
      return {
        stats: [
          { label: 'Mastery threshold (low skills)', value: `${thresholds.masteryThreshold}%` },
          { label: 'Support benchmark (overall mean)', value: `${thresholds.benchmark}%` },
          { label: 'Students flagged', value: String(stats.supportRoster.length) },
          { label: 'Source', value: stats.supportAnalysis.sourceLabel },
        ],
        tables: [
          {
            headers: ['Username', 'School', 'Mean %', `Skills <${thresholds.masteryThreshold}%`],
            rows: stats.supportRoster.slice(0, 10).map((s) => [
              s.username,
              s.school,
              s.overallSkillMean !== null ? `${s.overallSkillMean.toFixed(1)}%` : '—',
              s.lowSkills.length > 0
                ? s.lowSkills.map((l) => `${l.skill} (${l.value.toFixed(0)}%)`).join('; ')
                : 'None',
            ]),
          },
        ],
        notes: ['Missing skill observations are tracked separately and never counted as low skills.'],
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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex rounded border border-hairline bg-canvas">
            <button
              type="button"
              onClick={() => setSkillWebMode('masteryPct')}
              aria-pressed={skillWebMode === 'masteryPct'}
              className={`px-3 py-1 font-medium ${skillWebMode === 'masteryPct' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
            >
              % meeting ≥{thresholds.masteryThreshold}%
            </button>
            <button
              type="button"
              onClick={() => setSkillWebMode('mean')}
              aria-pressed={skillWebMode === 'mean'}
              className={`px-3 py-1 font-medium ${skillWebMode === 'mean' ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
            >
              Mean {masterySource === 'cdm' ? 'DINA posterior %' : 'score %'}
            </button>
          </div>
          <label className="flex items-center gap-2 text-ink-soft">
            <span>Mastery cutoff:</span>
            <input
              type="number"
              min={0}
              max={100}
              aria-label="Skill web mastery threshold percentage"
              value={thresholds.masteryThreshold}
              onChange={(e) =>
                onUpdateThresholds({ masteryThreshold: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
              }
              className="w-16 rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-ink"
            />
            <span>%</span>
          </label>
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.95fr)_minmax(420px,1.25fr)]">
          <div>
            <RadarChartSvg
              series={[
                {
                  label:
                    skillWebMode === 'masteryPct'
                      ? `% of students ≥${thresholds.masteryThreshold}% (${activeSourceLabel})`
                      : `Mean ${activeSourceLabel} %`,
                  values:
                    skillWebMode === 'masteryPct'
                      ? stats.masteryInsights.map((s) => s.metPct)
                      : stats.skillMeans,
                  color: 'var(--color-accent)',
                },
              ]}
            />
            <p className="mt-2 text-center text-[11px] text-ink-soft">
              {skillWebMode === 'masteryPct'
                ? `Plots the share of observed students meeting the ${thresholds.masteryThreshold}% mastery threshold — distinct from average score.`
                : `Plots the average ${activeSourceLabel} per skill — distinct from the % of students meeting the mastery threshold.`}
            </p>
          </div>
          <DataTable
            compact
            headers={['#', 'Skill', 'Mean', 'Med', 'SD', `≥${thresholds.masteryThreshold}%`, `<${thresholds.benchmark}% bench`]}
            rows={stats.rankedSkills.map((s, i) => [
              i + 1,
              s.name,
              `${s.mean.toFixed(1)}%`,
              `${s.median.toFixed(1)}%`,
              s.sd.toFixed(1),
              `${s.masteryPct.toFixed(1)}%`,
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
          <span className="text-[11px] text-ink-soft">
            Decision cutoff classifying each student&apos;s {activeSourceLabel} per skill. Updates percentages, insights, TNA, and student low-skill lists.
          </span>
        </div>
        <BulletChartSvg
          rows={stats.skillStats.map((s) => ({
            label: s.name,
            value: s.mean,
            masteryPct: s.masteryPct,
          }))}
          threshold={thresholds.masteryThreshold}
        />
        <p className="mt-1 mb-5 text-[11px] text-ink-soft">
          Bar = cohort mean {activeSourceLabel} % · Vertical line = {thresholds.masteryThreshold}% mastery threshold · Right label <span className="font-mono">% M</span> = % of observed students at or above {thresholds.masteryThreshold}%.
        </p>

        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Skill-wise mastery insights ({activeSourceLabel} vs {thresholds.masteryThreshold}%)
        </h3>
        <DataTable
          compact
          headers={['Skill', 'Obs / Miss', `≥${thresholds.masteryThreshold}%`, `<${thresholds.masteryThreshold}%`, 'Status', 'Interpretation']}
          rows={stats.masteryInsights.map((m) => [
            m.skill,
            `${m.observedCount} / ${m.missingCount}`,
            m.metPct !== null ? `${m.metPct.toFixed(1)}%` : '—',
            m.belowPct !== null ? `${m.belowPct.toFixed(1)}%` : '—',
            m.status,
            m.insightSentence,
          ])}
          filename="skill_mastery_insights.csv"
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-ink-soft">Skill correlation network graph</span>
              <label className="flex items-center gap-1.5 text-ink-soft">
                |r| ≥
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
            <p className="mb-2 text-[11px] text-ink-soft">
              Statistical cutoff: only undirected pairs with |r| at or above {thresholds.skillClusterThreshold.toFixed(2)} are drawn.
            </p>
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

        {/* Cross-sectional Skill Transition Network Analysis (TNA) */}
        <div className="mt-6 border-t border-hairline pt-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Skill Transition Network Analysis (TNA) · Conditional co-mastery at ≥{thresholds.masteryThreshold}%
            </h3>
            <span className="font-mono text-[11px] text-ink-soft">
              Min source n = {stats.transitionNet.minSupport}
            </span>
          </div>
          <p className="mb-3 rounded border border-hairline bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
            <span className="font-semibold text-ink">How to read:</span> Each cell shows the conditional probability{' '}
            <span className="font-mono text-ink">P(B ≥ {thresholds.masteryThreshold}% | A ≥ {thresholds.masteryThreshold}%)</span>{' '}
            = <span className="font-mono">n(A &amp; B met) / n(A met)</span> among students observed on both skills.
            This is <span className="font-medium text-ink">distinct from marginal mastery probability</span>{' '}
            <span className="font-mono">P(A ≥ {thresholds.masteryThreshold}%)</span>, which measures a single skill across the cohort.
            Because Bebras data is cross-sectional (single sitting), these values represent conditional co-mastery rather than temporal progression.
          </p>

          <DataTable
            compact
            headers={['From A \\ To B', ...SKILLS.map((s) => s.split(' ')[0])]}
            rows={SKILLS.map((fromName, a) => [
              fromName,
              ...SKILLS.map((__, b) => {
                if (a === b) return '—';
                const e = stats.transitionNet.matrix[a][b];
                if (!e) return '—';
                if (e.status === 'no_source_mastery') return 'undef (0)';
                if (e.status === 'insufficient_data') return `low n (${e.bothMet}/${e.sourceMet})`;
                if (e.status === 'zero_transitions') return `0% (0/${e.sourceMet})`;
                return `${((e.probability ?? 0) * 100).toFixed(0)}% (${e.bothMet}/${e.sourceMet})`;
              }),
            ])}
            cellStyle={(_, cIdx, val) => {
              if (cIdx === 0 || val === '—' || val.startsWith('undef') || val.startsWith('low')) return undefined;
              const pct = parseFloat(val);
              if (Number.isNaN(pct)) return undefined;
              return corrBg((pct - 50) / 50);
            }}
            filename="skill_transition_matrix.csv"
          />

          <div className="mt-4">
            <DataTable
              compact
              headers={['Skill', 'Marginal P(met)', 'Strongest Outgoing P(B|A)', 'Strongest Incoming P(A|B)', 'Data-driven insight']}
              rows={stats.transitionNet.perSkill.map((row) => [
                row.skill,
                row.marginalPct !== null ? `${row.marginalPct.toFixed(1)}% (${row.metCount}/${row.observedCount})` : '—',
                row.strongestOutgoing
                  ? `${((row.strongestOutgoing.probability ?? 0) * 100).toFixed(1)}% → ${row.strongestOutgoing.toSkill.split(' ')[0]} (${row.strongestOutgoing.bothMet}/${row.strongestOutgoing.sourceMet})`
                  : 'n/a',
                row.strongestIncoming
                  ? `${((row.strongestIncoming.probability ?? 0) * 100).toFixed(1)}% ← ${row.strongestIncoming.fromSkill.split(' ')[0]} (${row.strongestIncoming.bothMet}/${row.strongestIncoming.sourceMet})`
                  : 'n/a',
                row.insightSentence,
              ])}
              filename="skill_transition_insights.csv"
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
        headline={`${thresholds.schoolClusterMetric} distance (auto clustering)`}
        band="diagnostic"
        open={openSections.clusters ?? false}
        onToggle={(next) => onToggleSection('clusters', next)}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-ink">
            Distance metric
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
          <span className="text-[11px] text-ink-soft">
            Groups schools with similar 8-skill mean profiles. Hamming binarizes school means using the {thresholds.masteryThreshold}% mastery threshold.
          </span>
        </div>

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
                    series={[
                      {
                        label: `C${idx + 1} mean ${masterySource === 'cdm' ? 'posterior %' : 'score %'}`,
                        values: profile,
                        color: CHART_COLORS[idx % CHART_COLORS.length],
                      },
                    ]}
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
        headline={`Overall mean < ${thresholds.benchmark}% benchmark or ≥2 skills < ${thresholds.masteryThreshold}% mastery`}
        band="prescriptive"
        open={openSections.support ?? false}
        onToggle={(next) => onToggleSection('support', next)}
      >
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2 font-medium text-ink">
            <span>Support benchmark (%)</span>
            <input
              id="inlineBench"
              type="number"
              min={0}
              max={100}
              value={thresholds.benchmark}
              onChange={(e) => onUpdateThresholds({ benchmark: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
              className="w-16 rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
            />
          </label>
          <label className="flex items-center gap-2 font-medium text-ink">
            <span>Mastery threshold (%)</span>
            <input
              id="inlineSupportMasteryThr"
              type="number"
              min={0}
              max={100}
              value={thresholds.masteryThreshold}
              onChange={(e) =>
                onUpdateThresholds({ masteryThreshold: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
              }
              className="w-16 rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
            />
          </label>
        </div>
        <p className="mb-4 rounded border border-hairline bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
          <span className="font-semibold text-ink">Source:</span> {stats.supportAnalysis.sourceLabel}.{' '}
          <span className="font-medium text-ink">Low skills per student</span> are identified strictly against the{' '}
          <span className="font-mono text-ink">{thresholds.masteryThreshold}%</span> mastery threshold (never flagging skills meeting it).{' '}
          <span className="font-medium text-ink">Support benchmark ({thresholds.benchmark}%)</span> checks each student&apos;s overall mean skill score.
          {stats.supportAnalysis.studentsWithMissingSkills > 0 && (
            <> {stats.supportAnalysis.studentsWithMissingSkills} student(s) have missing skill observations, which are listed separately and excluded from low-skill counts.</>
          )}
        </p>

        <div className="mb-5 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Cohort share below {thresholds.masteryThreshold}% mastery threshold
            </h3>
            <StackedBarChartSvg
              items={stats.supportAnalysis.groupSummary.map((g) => ({
                label: g.skill,
                below: g.belowCount,
                atOrAbove: g.metCount,
              }))}
              belowLabel={`Below ${thresholds.masteryThreshold}% mastery`}
              atOrAboveLabel={`At or above ${thresholds.masteryThreshold}%`}
              ariaLabel={`Students below ${thresholds.masteryThreshold}% mastery threshold by skill`}
            />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Group-level low-skill summary (per skill)
            </h3>
            <DataTable
              compact
              headers={['Skill', 'Below thr.', 'Observed', 'Missing', '% Below']}
              rows={stats.supportAnalysis.groupSummary.map((g) => [
                g.skill,
                g.belowCount,
                g.observedCount,
                g.missingCount,
                g.belowPct !== null ? `${g.belowPct.toFixed(1)}%` : '—',
              ])}
              filename="support_group_summary.csv"
            />
          </div>
        </div>

        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Individual students needing support ({stats.supportRoster.length})
        </h3>
        <DataTable
          headers={[
            'Username',
            'School',
            'Std',
            'Skill Avg %',
            `Low skills (<${thresholds.masteryThreshold}%)`,
            'Missing skills',
            'Flag reason',
          ]}
          rows={stats.supportRoster.map((s) => [
            s.username,
            s.school,
            s.std,
            s.overallSkillMean !== null ? `${s.overallSkillMean.toFixed(1)}%` : '—',
            s.lowSkills.length > 0
              ? s.lowSkills.map((l) => `${l.skill} (${l.value.toFixed(1)}%)`).join(', ')
              : 'None',
            s.missingSkills.length > 0 ? s.missingSkills.join(', ') : '—',
            s.flaggedReason,
          ])}
          filename="students_needing_support.csv"
        />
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
