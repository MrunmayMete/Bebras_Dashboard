import { useMemo, useState } from 'react';
import { ArrowRight, Globe2, Languages, Layers, Sparkles, Users } from 'lucide-react';
import {
  CHART_COLORS,
  type GeneratedInsight,
  type MatchedQuestion,
  type RoleColumns,
  type SectionInsightData,
  type TabId,
  type ThresholdSettings,
} from '../lib/types';
import {
  computeDimensionBreakdown,
  computeSkillCrossTab,
  type BreakdownDimension,
  type GeographyLevel,
} from '../lib/breakdowns';
import {
  PieChartSvg,
  RadarChartSvg,
  SimpleBarChartSvg,
} from './Charts';
import { DataTable } from './DataTable';
import { AiInsightBlock } from './AiInsightBlock';

interface BreakdownTabProps {
  students: string[][];
  rawHeader: string[];
  roleCols: RoleColumns;
  skillMatrix: (number | null)[][];
  identifiedQuestions: MatchedQuestion[];
  masterySource: 'scoring' | 'cdm';
  thresholds: ThresholdSettings;
  insights: Record<string, GeneratedInsight>;
  onSaveInsight: (key: string, insight: GeneratedInsight) => void;
  onGoToUpload: () => void;
  onGoToLog: () => void;
  initialDimension?: BreakdownDimension;
}

const DIMENSION_TABS: Array<{
  id: BreakdownDimension;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'category', label: 'Category', subtitle: 'Brahmagupta & Bhaskara', icon: Layers },
  { id: 'language', label: 'Language', subtitle: 'Assessment medium', icon: Languages },
  { id: 'gender', label: 'Gender', subtitle: 'Gender equity', icon: Users },
  { id: 'skill', label: 'Skill', subtitle: 'Cross-dimension skill view', icon: Sparkles },
  { id: 'geography', label: 'Geography', subtitle: 'State, district & school', icon: Globe2 },
];

function heatBg(val: number | null): React.CSSProperties | undefined {
  if (val === null || Number.isNaN(val)) return undefined;
  const ratio = Math.max(0, Math.min(1, val / 100));
  if (ratio < 0.38) return { backgroundColor: `rgba(155, 71, 40, ${0.15 + (0.38 - ratio) * 0.45})` };
  if (ratio > 0.62) return { backgroundColor: `rgba(36, 83, 67, ${0.12 + (ratio - 0.62) * 0.48})` };
  return { backgroundColor: 'rgba(168, 116, 36, 0.12)' };
}

export function BreakdownTab({
  students,
  rawHeader,
  roleCols,
  skillMatrix,
  identifiedQuestions,
  masterySource,
  thresholds,
  insights,
  onSaveInsight,
  onGoToUpload,
  onGoToLog,
  initialDimension = 'category',
}: BreakdownTabProps) {
  const [dimension, setDimension] = useState<BreakdownDimension>(initialDimension);
  const [geoLevel, setGeoLevel] = useState<GeographyLevel>('district');
  const [skillSlice, setSkillSlice] = useState<Exclude<BreakdownDimension, 'skill'>>('category');
  const [skillGeoLevel, setSkillGeoLevel] = useState<GeographyLevel>('state');

  const summarySnapshots = useMemo(() => {
    const cat = computeDimensionBreakdown(
      students,
      skillMatrix,
      identifiedQuestions,
      roleCols,
      'category',
      thresholds.benchmark,
      thresholds.masteryThreshold,
      'district',
      rawHeader,
    );
    const lang = computeDimensionBreakdown(
      students,
      skillMatrix,
      identifiedQuestions,
      roleCols,
      'language',
      thresholds.benchmark,
      thresholds.masteryThreshold,
      'district',
      rawHeader,
    );
    const gen = computeDimensionBreakdown(
      students,
      skillMatrix,
      identifiedQuestions,
      roleCols,
      'gender',
      thresholds.benchmark,
      thresholds.masteryThreshold,
      'district',
      rawHeader,
    );
    const geo = computeDimensionBreakdown(
      students,
      skillMatrix,
      identifiedQuestions,
      roleCols,
      'geography',
      thresholds.benchmark,
      thresholds.masteryThreshold,
      geoLevel,
      rawHeader,
    );
    return { category: cat, language: lang, gender: gen, geography: geo };
  }, [students, skillMatrix, identifiedQuestions, roleCols, thresholds.benchmark, thresholds.masteryThreshold, geoLevel, rawHeader]);

  const activeDimResult = useMemo(() => {
    if (dimension === 'skill') {
      return computeDimensionBreakdown(
        students,
        skillMatrix,
        identifiedQuestions,
        roleCols,
        skillSlice,
        thresholds.benchmark,
        thresholds.masteryThreshold,
        skillGeoLevel,
        rawHeader,
      );
    }
    return summarySnapshots[dimension];
  }, [dimension, summarySnapshots, students, skillMatrix, identifiedQuestions, roleCols, skillSlice, skillGeoLevel, thresholds.benchmark, thresholds.masteryThreshold, rawHeader]);

  const skillCrossTab = useMemo(
    () =>
      computeSkillCrossTab(
        skillMatrix,
        activeDimResult,
        thresholds.benchmark,
        thresholds.masteryThreshold,
      ),
    [skillMatrix, activeDimResult, thresholds.benchmark, thresholds.masteryThreshold],
  );

  if (students.length === 0 || identifiedQuestions.length === 0) {
    return (
      <div className="rounded border border-hairline bg-panel p-10 text-center">
        <h1 className="font-serif text-2xl font-medium text-ink">No dataset loaded yet</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          Upload a Bebras raw scores file and Q-matrix framework (or click Load sample data) to compare performance by category, language, gender, skill, and geography.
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

  const getInsightData = (): SectionInsightData => ({
    stats: [
      { label: 'Active view', value: dimension === 'skill' ? `Skill × ${skillSlice}` : dimension },
      { label: 'Groups', value: String(activeDimResult.groups.length) },
      ...(activeDimResult.leader
        ? [{ label: 'Highest group', value: `${activeDimResult.leader.name} (${(activeDimResult.leader.overallSkillMean ?? 0).toFixed(1)}%)` }]
        : []),
      ...(activeDimResult.spreadPts !== null
        ? [{ label: 'Top–bottom spread', value: `${activeDimResult.spreadPts.toFixed(1)} pts` }]
        : []),
    ],
    tables: [
      {
        headers: ['Group', 'Students', 'Mean Skill %', 'Mean Total %', `% >= ${thresholds.masteryThreshold}%`],
        rows: activeDimResult.groups.slice(0, 15).map((g) => [
          g.name,
          String(g.count),
          g.overallSkillMean !== null ? `${g.overallSkillMean.toFixed(1)}%` : '—',
          g.totalMean !== null ? `${g.totalMean.toFixed(1)}%` : '—',
          `${g.masteryPct.toFixed(1)}%`,
        ]),
      },
    ],
    notes: [
      `Mastery source: ${masterySource === 'cdm' ? 'CDM DINA' : 'Bebras tier scoring'}`,
      `Support benchmark: ${thresholds.benchmark}%, Mastery threshold: ${thresholds.masteryThreshold}%`,
    ],
  });

  const radarGroups = activeDimResult.groups.slice(0, 4);
  const crossTabHeaders = [
    'Skill',
    'Overall',
    ...activeDimResult.groups.slice(0, 8).map((g) => g.name),
  ];

  const rankedSkillCross = [...skillCrossTab].sort((a, b) => (b.overallMean ?? -1) - (a.overallMean ?? -1));
  const topSkill = rankedSkillCross[0];
  const lowSkill = rankedSkillCross[rankedSkillCross.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Performance Breakdowns</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Compare {students.length} students across Category (Brahmagupta & Bhaskara), Language, Gender, Skill, and Geography.
          </p>
        </div>
        <div className="text-xs text-ink-soft">
          Source:{' '}
          <span className="font-medium text-ink">
            {masterySource === 'cdm' ? 'CDM DINA mastery' : 'Bebras tier scoring'}
          </span>{' '}
          · Benchmark <span className="font-mono">{thresholds.benchmark}%</span> · Mastery{' '}
          <span className="font-mono">{thresholds.masteryThreshold}%</span>
        </div>
      </div>

      {/* 5-dimension quick overview cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {DIMENSION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = dimension === tab.id;
          let metric = '—';
          let detail = tab.subtitle;

          if (tab.id === 'skill') {
            metric = topSkill?.overallMean !== null && topSkill?.overallMean !== undefined ? `${topSkill.overallMean.toFixed(1)}%` : '—';
            detail = topSkill && lowSkill ? `Gap ${((topSkill.overallMean ?? 0) - (lowSkill.overallMean ?? 0)).toFixed(1)} pts` : '8 skills';
          } else {
            const snap = summarySnapshots[tab.id];
            if (snap.groups.length === 0) {
              metric = 'Unmapped';
              detail = 'Map in Log';
            } else if (snap.spreadPts !== null) {
              metric = `${snap.spreadPts.toFixed(1)} pts`;
              detail = `${snap.leader?.name ?? '—'} leads`;
            } else {
              metric = `${snap.groups[0]?.overallSkillMean?.toFixed(1) ?? '—'}%`;
              detail = `${snap.groups.length} group`;
            }
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDimension(tab.id)}
              aria-pressed={active}
              className={`rounded border p-3.5 text-left transition-colors ${
                active
                  ? 'border-accent bg-accent-soft/60'
                  : 'border-hairline bg-panel hover:border-accent/60'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={`font-semibold ${active ? 'text-accent' : 'text-ink'}`}>{tab.label}</span>
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-accent' : 'text-ink-soft'}`} aria-hidden="true" />
              </div>
              <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">{metric}</div>
              <div className="mt-0.5 truncate text-[11px] text-ink-soft">{detail}</div>
            </button>
          );
        })}
      </div>

      {/* Controls row for Geography / Skill cross-tab */}
      {(dimension === 'geography' || dimension === 'skill') && (
        <div className="flex flex-wrap items-center gap-4 rounded border border-hairline bg-panel px-4 py-3 text-xs">
          {dimension === 'geography' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">Geography level</span>
              <div className="inline-flex rounded border border-hairline bg-canvas">
                {(['state', 'district', 'school'] as GeographyLevel[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setGeoLevel(lv)}
                    className={`px-3 py-1 font-medium capitalize ${
                      geoLevel === lv ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>
          )}
          {dimension === 'skill' && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                <span className="font-semibold text-ink">Compare skills across</span>
                <select
                  value={skillSlice}
                  onChange={(e) => setSkillSlice(e.target.value as Exclude<BreakdownDimension, 'skill'>)}
                  className="rounded border border-hairline bg-canvas px-2.5 py-1 text-ink"
                >
                  <option value="category">Category (Brahmagupta / Bhaskara)</option>
                  <option value="language">Language</option>
                  <option value="gender">Gender</option>
                  <option value="geography">Geography</option>
                </select>
              </label>
              {skillSlice === 'geography' && (
                <select
                  value={skillGeoLevel}
                  onChange={(e) => setSkillGeoLevel(e.target.value as GeographyLevel)}
                  aria-label="Geography slice level"
                  className="rounded border border-hairline bg-canvas px-2.5 py-1 text-ink"
                >
                  <option value="state">State</option>
                  <option value="district">District</option>
                  <option value="school">School</option>
                </select>
              )}
            </div>
          )}
        </div>
      )}

      {/* Unmapped column helpful notice */}
      {dimension !== 'skill' && activeDimResult.groups.length === 0 ? (
        <section className="rounded border border-hairline bg-panel p-8 text-center">
          <h2 className="font-serif text-xl font-medium text-ink">
            {dimension === 'category'
              ? 'No Category column detected'
              : dimension === 'language'
                ? 'No Language column detected'
                : dimension === 'gender'
                  ? 'No Gender column detected'
                  : `No ${geoLevel} column detected`}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ink-soft">
            {activeDimResult.note} You can map any column in your CSV/Excel file manually from the Processing Log.
          </p>
          <button
            type="button"
            onClick={onGoToLog}
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            Open Processing Log
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      ) : dimension === 'skill' ? (
        /* SKILL CROSS-DIMENSION VIEW */
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Strongest skill</div>
              <div className="mt-1 font-serif text-lg font-medium text-ink">{topSkill?.skill ?? '—'}</div>
              <div className="font-mono text-xs text-accent">
                {topSkill?.overallMean !== null && topSkill?.overallMean !== undefined ? `${topSkill.overallMean.toFixed(1)}%` : '—'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Weakest skill</div>
              <div className="mt-1 font-serif text-lg font-medium text-ink">{lowSkill?.skill ?? '—'}</div>
              <div className="font-mono text-xs text-rust">
                {lowSkill?.overallMean !== null && lowSkill?.overallMean !== undefined ? `${lowSkill.overallMean.toFixed(1)}%` : '—'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Skill spread</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {topSkill && lowSkill
                  ? `${((topSkill.overallMean ?? 0) - (lowSkill.overallMean ?? 0)).toFixed(1)} pts`
                  : '—'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Active slice groups</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {activeDimResult.groups.length}
              </div>
              <div className="text-[11px] text-ink-soft capitalize">{activeDimResult.columnLabel}</div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded border border-hairline bg-panel p-5">
              <h2 className="mb-3 font-serif text-lg font-medium text-ink">Skill ranking (mean %)</h2>
              <SimpleBarChartSvg
                items={rankedSkillCross.map((s) => ({
                  label: s.skill,
                  value: s.overallMean ?? 0,
                  color: (s.overallMean ?? 0) < thresholds.benchmark ? 'var(--color-rust)' : 'var(--color-accent)',
                }))}
                ariaLabel="Ranked computational thinking skill scores"
              />
            </section>
            <section className="rounded border border-hairline bg-panel p-5">
              <h2 className="mb-3 font-serif text-lg font-medium text-ink">
                8-skill overlay by {activeDimResult.columnLabel}
              </h2>
              {radarGroups.length > 0 ? (
                <RadarChartSvg
                  series={radarGroups.map((g, idx) => ({
                    label: `${g.name} (n=${g.count})`,
                    values: g.skillMeans,
                    color: CHART_COLORS[idx % CHART_COLORS.length],
                  }))}
                />
              ) : (
                <p className="py-8 text-xs text-ink-soft">
                  Selected slice column is not mapped in this dataset. Choose another slice or map it in Processing Log.
                </p>
              )}
            </section>
          </div>

          <section className="rounded border border-hairline bg-panel p-5">
            <h2 className="mb-3 font-serif text-lg font-medium text-ink">
              Skill × {activeDimResult.columnLabel} heatmap
            </h2>
            <DataTable
              compact
              headers={crossTabHeaders}
              rows={rankedSkillCross.map((r) => [
                r.skill,
                r.overallMean !== null ? `${r.overallMean.toFixed(1)}%` : '—',
                ...r.byGroup.slice(0, 8).map((v) => (v !== null ? `${v.toFixed(1)}%` : '—')),
              ])}
              cellStyle={(_, cIdx, val) => (cIdx >= 1 ? heatBg(parseFloat(val)) : undefined)}
              filename={`skill_by_${skillSlice}.csv`}
            />
            <AiInsightBlock
              sectionKey="breakdown"
              sectionTitle="Performance breakdowns"
              category="diagnostic"
              insight={insights.breakdown}
              onSaveInsight={onSaveInsight}
              getData={getInsightData}
            />
          </section>
        </div>
      ) : (
        /* CATEGORY / LANGUAGE / GENDER / GEOGRAPHY VIEW */
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Highest performing</div>
              <div className="mt-1 truncate font-serif text-lg font-medium text-ink">
                {activeDimResult.leader?.name ?? '—'}
              </div>
              <div className="font-mono text-xs text-accent">
                {activeDimResult.leader?.overallSkillMean !== null && activeDimResult.leader?.overallSkillMean !== undefined
                  ? `${activeDimResult.leader.overallSkillMean.toFixed(1)}% (n=${activeDimResult.leader.count})`
                  : '—'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Lowest performing</div>
              <div className="mt-1 truncate font-serif text-lg font-medium text-ink">
                {activeDimResult.laggard?.name ?? '—'}
              </div>
              <div className="font-mono text-xs text-rust">
                {activeDimResult.laggard?.overallSkillMean !== null && activeDimResult.laggard?.overallSkillMean !== undefined
                  ? `${activeDimResult.laggard.overallSkillMean.toFixed(1)}% (n=${activeDimResult.laggard.count})`
                  : 'Single group'}
              </div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Group spread</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {activeDimResult.spreadPts !== null ? `${activeDimResult.spreadPts.toFixed(1)} pts` : '—'}
              </div>
              <div className="text-[11px] text-ink-soft">Skill mean gap</div>
            </div>
            <div className="rounded border border-hairline bg-panel p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-ink-soft">Groups detected</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {activeDimResult.groups.length}
              </div>
              <div className="text-[11px] text-ink-soft">
                Column: {activeDimResult.columnLabel}
              </div>
            </div>
          </div>

          {activeDimResult.groups.some((g) => g.count < 10) && (
            <p className="rounded border border-amber/35 bg-amber-soft/50 px-3.5 py-2 text-xs text-ink">
              Note: Groups with fewer than 10 students ({activeDimResult.groups.filter((g) => g.count < 10).map((g) => `${g.name}: n=${g.count}`).join(', ')}) should be interpreted cautiously.
            </p>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded border border-hairline bg-panel p-5">
              <h2 className="mb-3 font-serif text-lg font-medium text-ink">
                Mean skill score by {activeDimResult.columnLabel}
              </h2>
              <SimpleBarChartSvg
                items={activeDimResult.groups.slice(0, 15).map((g) => ({
                  label: `${g.name} (n=${g.count})`,
                  value: g.overallSkillMean ?? 0,
                  color: (g.overallSkillMean ?? 0) < thresholds.benchmark ? 'var(--color-rust)' : 'var(--color-accent)',
                }))}
                ariaLabel={`Mean skill score by ${activeDimResult.columnLabel}`}
              />
            </section>
            <section className="rounded border border-hairline bg-panel p-5">
              <h2 className="mb-3 font-serif text-lg font-medium text-ink">
                8-skill profile comparison{activeDimResult.groups.length > 4 ? ' (top 4 groups)' : ''}
              </h2>
              <RadarChartSvg
                series={radarGroups.map((g, idx) => ({
                  label: g.name,
                  values: g.skillMeans,
                  color: CHART_COLORS[idx % CHART_COLORS.length],
                }))}
              />
            </section>
          </div>

          <section className="rounded border border-hairline bg-panel p-5">
            <h2 className="mb-3 font-serif text-lg font-medium text-ink">
              Student distribution & summary table
            </h2>
            <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.85fr)_minmax(460px,1.35fr)]">
              <PieChartSvg
                slices={activeDimResult.groups.map((g, i) => ({
                  label: g.name,
                  value: g.count,
                  color: CHART_COLORS[i % CHART_COLORS.length],
                }))}
                ariaLabel={`Student share by ${activeDimResult.columnLabel}`}
              />
              <DataTable
                compact
                headers={[
                  activeDimResult.columnLabel,
                  'n',
                  'Share',
                  'Skill %',
                  'Total %',
                  'Med Total',
                  `>=${thresholds.masteryThreshold}%`,
                  `<${thresholds.benchmark}%`,
                  'Strongest',
                  'Weakest',
                ]}
                rows={activeDimResult.groups.map((g) => [
                  g.name,
                  g.count,
                  `${g.sharePct.toFixed(1)}%`,
                  g.overallSkillMean !== null ? `${g.overallSkillMean.toFixed(1)}%` : '—',
                  g.totalMean !== null ? `${g.totalMean.toFixed(1)}%` : '—',
                  g.medianTotal !== null ? `${g.medianTotal.toFixed(1)}%` : '—',
                  `${g.masteryPct.toFixed(1)}%`,
                  `${g.belowBenchmarkPct.toFixed(1)}%`,
                  g.strongestSkill ? `${g.strongestSkill.name}` : '—',
                  g.weakestSkill ? `${g.weakestSkill.name}` : '—',
                ])}
                filename={`performance_by_${dimension}.csv`}
              />
            </div>
          </section>

          <section className="rounded border border-hairline bg-panel p-5">
            <h2 className="mb-3 font-serif text-lg font-medium text-ink">
              {activeDimResult.columnLabel} × Skill heatmap
            </h2>
            <DataTable
              compact
              headers={crossTabHeaders}
              rows={skillCrossTab.map((r) => [
                r.skill,
                r.overallMean !== null ? `${r.overallMean.toFixed(1)}%` : '—',
                ...r.byGroup.slice(0, 8).map((v) => (v !== null ? `${v.toFixed(1)}%` : '—')),
              ])}
              cellStyle={(_, cIdx, val) => (cIdx >= 1 ? heatBg(parseFloat(val)) : undefined)}
              filename={`${dimension}_skill_heatmap.csv`}
            />
            <AiInsightBlock
              sectionKey="breakdown"
              sectionTitle="Performance breakdowns"
              category="diagnostic"
              insight={insights.breakdown}
              onSaveInsight={onSaveInsight}
              getData={getInsightData}
            />
          </section>
        </div>
      )}
    </div>
  );
}

export type { TabId };
