import {
  BEBRAS_TIER_POINTS,
  SKILLS,
  TIER_ORDER,
  type CdmResult,
  type CompareQInfo,
  type MatchedQuestion,
  type RoleColumns,
  type StudentTierPercents,
  type TabId,
  type ThresholdSettings,
  type TierName,
  type TtestRun,
} from './types';
import {
  dLabel,
  hierarchicalCluster,
  mean,
  median,
  pearson,
  stdDev,
  unionFind,
} from './stats';
import {
  abilityBandIndex,
  computeStudentTotalPercent,
  decileBinIndex,
  schoolLabel,
} from './parser';

export type RecommendationCategory = 'where' | 'why' | 'what';
export type RecommendationValence = 'negative' | 'positive' | 'mixed' | 'neutral';

export type RecommendationEvidenceKind =
  | 'schoolSkillHeatmap'
  | 'skillRanking'
  | 'outperformScatter'
  | 'correlationMatrix'
  | 'standardTable'
  | 'districtTable'
  | 'skillBreadth'
  | 'ttestTop'
  | 'masteryGap'
  | 'questionDiscrim'
  | 'clusterTable'
  | 'cdmItems'
  | 'compareQ'
  | 'slopeGap'
  | 'decileSkew'
  | 'tierDrop'
  | 'tippingPoint'
  | 'none';

export interface RecommendationItem {
  id: string;
  num: number;
  category: RecommendationCategory;
  title: string;
  valence: RecommendationValence;
  severity: number; // 0..100 for sorting and tint intensity
  summary: string;
  detail: string;
  navTab: TabId;
  navKey: string;
  evidenceKind: RecommendationEvidenceKind;
  evidenceRows?: { headers: string[]; rows: string[][] };
  metrics?: Array<{ label: string; value: string }>;
}

export interface RecommendationsContext {
  students: string[][];
  roleCols: RoleColumns;
  skillMatrix: (number | null)[][];
  tierPercents: StudentTierPercents[];
  identifiedQuestions: MatchedQuestion[];
  allMatched: MatchedQuestion[];
  thresholds: ThresholdSettings;
  masterySource: 'scoring' | 'cdm';
  cdmResult: CdmResult | null;
  compareQInfo: CompareQInfo | null;
  ttestRuns: TtestRun[];
}

export interface SchoolAggregate {
  name: string;
  indices: number[];
  count: number;
  skillMeans: (number | null)[];
  overallMean: number | null;
  belowBenchmarkPct: number;
  totalMean: number | null;
}

export function computeSchoolAggregates(
  students: string[][],
  roleCols: RoleColumns,
  skillMatrix: (number | null)[][],
  identifiedQuestions: MatchedQuestion[],
  benchmark: number,
): SchoolAggregate[] {
  const bySchool = new Map<string, number[]>();
  students.forEach((row, i) => {
    const s = schoolLabel(row, roleCols.school);
    const list = bySchool.get(s);
    if (list) list.push(i);
    else bySchool.set(s, [i]);
  });

  const aggs: SchoolAggregate[] = [];
  bySchool.forEach((indices, name) => {
    const skillMeans = SKILLS.map((_, j) => {
      const vals = indices.map((i) => skillMatrix[i]?.[j]).filter((v): v is number => v !== null && v !== undefined);
      return vals.length ? mean(vals) : null;
    });
    const validSkills = skillMeans.filter((v): v is number => v !== null);
    const overallMean = validSkills.length ? mean(validSkills) : null;

    let belowCount = 0;
    let totalScored = 0;
    indices.forEach((i) => {
      const rowSkills = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
      if (!rowSkills.length) return;
      totalScored++;
      if ((mean(rowSkills) ?? 0) < benchmark) belowCount++;
    });
    const totals = indices
      .map((i) => computeStudentTotalPercent(students[i], identifiedQuestions))
      .filter((v): v is number => v !== null);

    aggs.push({
      name,
      indices,
      count: indices.length,
      skillMeans,
      overallMean,
      belowBenchmarkPct: totalScored > 0 ? (belowCount / totalScored) * 100 : 0,
      totalMean: totals.length ? mean(totals) : null,
    });
  });

  return aggs.sort((a, b) => (b.overallMean ?? -1) - (a.overallMean ?? -1));
}

export function computeClusterGroups(
  schools: SchoolAggregate[],
  thresholds: ThresholdSettings,
): { groups: SchoolAggregate[][]; distanceFn: (i: number, j: number) => number | null } {
  const n = schools.length;
  const distFn = (i: number, j: number): number | null => {
    const a = schools[i].skillMeans;
    const b = schools[j].skillMeans;
    if (thresholds.schoolClusterMetric === 'euclidean') {
      let sumSq = 0;
      let k = 0;
      for (let s = 0; s < SKILLS.length; s++) {
        if (a[s] !== null && b[s] !== null) {
          sumSq += (a[s]! - b[s]!) ** 2;
          k++;
        }
      }
      return k > 0 ? Math.sqrt(sumSq) : null;
    }
    if (thresholds.schoolClusterMetric === 'hamming') {
      let diff = 0;
      let k = 0;
      for (let s = 0; s < SKILLS.length; s++) {
        if (a[s] !== null && b[s] !== null) {
          const ma = a[s]! >= thresholds.masteryThreshold ? 1 : 0;
          const mb = b[s]! >= thresholds.masteryThreshold ? 1 : 0;
          if (ma !== mb) diff++;
          k++;
        }
      }
      return k > 0 ? diff : null;
    }
    // pct mean absolute difference
    let sumAbs = 0;
    let k = 0;
    for (let s = 0; s < SKILLS.length; s++) {
      if (a[s] !== null && b[s] !== null) {
        sumAbs += Math.abs(a[s]! - b[s]!);
        k++;
      }
    }
    return k > 0 ? sumAbs / k : null;
  };

  if (n === 0) return { groups: [], distanceFn: distFn };
  const thr =
    thresholds.schoolClusterMetric === 'euclidean'
      ? thresholds.schoolClusterEuclideanThreshold
      : thresholds.schoolClusterMetric === 'hamming'
        ? thresholds.schoolClusterHammingThreshold
        : thresholds.schoolClusterThreshold;

  const uf = unionFind(n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = distFn(i, j);
      if (d !== null && d <= thr) uf.union(i, j);
    }
  }
  const map = new Map<number, SchoolAggregate[]>();
  for (let i = 0; i < n; i++) {
    const r = uf.find(i);
    const list = map.get(r);
    if (list) list.push(schools[i]);
    else map.set(r, [schools[i]]);
  }
  const groups = [...map.values()].sort((a, b) => {
    const ma = mean(a.map((s) => s.overallMean).filter((v): v is number => v !== null)) ?? -1;
    const mb = mean(b.map((s) => s.overallMean).filter((v): v is number => v !== null)) ?? -1;
    return mb - ma;
  });
  return { groups, distanceFn: distFn };
}

export function computeSkillCorrelations(skillMatrix: (number | null)[][]): (number | null)[][] {
  const mat: (number | null)[][] = Array.from({ length: SKILLS.length }, () =>
    Array<number | null>(SKILLS.length).fill(null),
  );
  for (let i = 0; i < SKILLS.length; i++) {
    mat[i][i] = 1;
    for (let j = i + 1; j < SKILLS.length; j++) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (let r = 0; r < skillMatrix.length; r++) {
        const a = skillMatrix[r]?.[i];
        const b = skillMatrix[r]?.[j];
        if (a !== null && a !== undefined && b !== null && b !== undefined) {
          xs.push(a);
          ys.push(b);
        }
      }
      const r = pearson(xs, ys);
      mat[i][j] = r;
      mat[j][i] = r;
    }
  }
  return mat;
}

export function computeQuestionDiscrimination(
  students: string[][],
  identifiedQuestions: MatchedQuestion[],
) {
  const totalPcts = students.map((row) => computeStudentTotalPercent(row, identifiedQuestions));
  return identifiedQuestions.map((q) => {
    if (!q.tier) return { q, discrim: null as number | null, meanPct: null as number | null, topMed: null as number | null, botMed: null as number | null };
    const pts = BEBRAS_TIER_POINTS[q.tier];
    const minP = Math.min(pts.wrong, 0);
    const maxP = pts.correct;
    const pairs: Array<{ total: number; qPct: number }> = [];
    students.forEach((row, i) => {
      const tp = totalPcts[i];
      if (tp === null) return;
      const raw = parseFloat(String(row[q.colIndex] ?? ''));
      const val = Number.isNaN(raw) ? 0 : raw;
      const qPct = Math.max(0, Math.min(100, ((val - minP) / (maxP - minP)) * 100));
      pairs.push({ total: tp, qPct });
    });
    if (pairs.length < 4) return { q, discrim: null, meanPct: null, topMed: null, botMed: null };
    pairs.sort((a, b) => a.total - b.total);
    const cut = Math.max(1, Math.floor(pairs.length * 0.27));
    const bot = pairs.slice(0, cut).map((p) => p.qPct);
    const top = pairs.slice(pairs.length - cut).map((p) => p.qPct);
    const botMed = median(bot);
    const topMed = median(top);
    const discrim = topMed !== null && botMed !== null ? topMed - botMed : null;
    return {
      q,
      discrim,
      meanPct: mean(pairs.map((p) => p.qPct)),
      topMed,
      botMed,
    };
  });
}

export function computeOutperformingMiddleSchools(
  schools: SchoolAggregate[],
  margin: number,
) {
  const valid = schools.filter((s) => s.overallMean !== null && s.count > 0);
  if (valid.length < 3) return { rows: [] as Array<SchoolAggregate & { expected: number; gap: number; thirdLabel: string }>, cutLow: 0, cutHigh: 0 };
  const sorted = [...valid].sort((a, b) => (a.totalMean ?? a.overallMean ?? 0) - (b.totalMean ?? b.overallMean ?? 0));
  const lo = Math.floor(sorted.length / 3);
  const hi = Math.floor((sorted.length * 2) / 3);
  const cutLow = sorted[lo]?.totalMean ?? sorted[lo]?.overallMean ?? 0;
  const cutHigh = sorted[hi]?.totalMean ?? sorted[hi]?.overallMean ?? 0;
  const overallAvg = mean(valid.map((s) => s.overallMean!)) ?? 0;
  const rows = valid
    .map((s) => {
      const score = s.totalMean ?? s.overallMean ?? 0;
      const expected = overallAvg;
      const gap = (s.overallMean ?? 0) - expected;
      const thirdLabel = score < cutLow ? 'Lower third' : score >= cutHigh ? 'Upper third' : 'Middle third';
      return { ...s, expected, gap, thirdLabel };
    })
    .filter((s) => s.thirdLabel === 'Middle third' && Math.abs(s.gap) >= 0)
    .sort((a, b) => b.gap - a.gap);
  const outperformers = rows.filter((r) => r.gap >= margin);
  return { rows: outperformers.length > 0 ? outperformers : rows, outperformers, cutLow, cutHigh, overallAvg };
}

export function computeAllRecommendations(ctx: RecommendationsContext): RecommendationItem[] {
  const {
    students,
    roleCols,
    skillMatrix,
    tierPercents,
    identifiedQuestions,
    thresholds,
    cdmResult,
    compareQInfo,
    ttestRuns,
  } = ctx;

  if (students.length === 0 || identifiedQuestions.length === 0) return [];

  const recs: RecommendationItem[] = [];
  const skillMeans = SKILLS.map((_, j) => {
    const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
    return vals.length ? mean(vals) : null;
  });

  const validSkillEntries = skillMeans
    .map((val, idx) => ({ name: SKILLS[idx], idx, val }))
    .filter((e): e is { name: (typeof SKILLS)[number]; idx: number; val: number } => e.val !== null)
    .sort((a, b) => a.val - b.val);

  const weakestSkill = validSkillEntries[0] ?? null;
  const strongestSkill = validSkillEntries[validSkillEntries.length - 1] ?? null;
  const schools = computeSchoolAggregates(students, roleCols, skillMatrix, identifiedQuestions, thresholds.benchmark);

  // #1 School-skill targets
  const schoolSkillPairs: Array<{ school: string; skill: string; val: number; count: number }> = [];
  schools.forEach((s) => {
    s.skillMeans.forEach((val, j) => {
      if (val !== null) schoolSkillPairs.push({ school: s.name, skill: SKILLS[j], val, count: s.count });
    });
  });
  schoolSkillPairs.sort((a, b) => a.val - b.val);
  const worstPair = schoolSkillPairs[0];
  if (worstPair) {
    const topTargets = schoolSkillPairs.slice(0, 5);
    recs.push({
      id: 'rec-1',
      num: 1,
      category: 'where',
      title: `Prioritize ${worstPair.skill} at ${worstPair.school}`,
      valence: 'negative',
      severity: Math.round(Math.max(10, Math.min(100, 100 - worstPair.val))),
      summary: `The sharpest school-by-skill gap is ${worstPair.skill} at ${worstPair.school} (${worstPair.val.toFixed(1)}%, n=${worstPair.count}).`,
      detail: `Focusing targeted coaching on the five lowest school-skill cells reaches the students furthest behind rather than spreading effort evenly across mastered topics.`,
      navTab: 'dashboard',
      navKey: 'schools',
      evidenceKind: 'schoolSkillHeatmap',
      evidenceRows: {
        headers: ['School', 'Skill', 'Mean %', 'Students'],
        rows: topTargets.map((t) => [t.school, t.skill, `${t.val.toFixed(1)}%`, String(t.count)]),
      },
      metrics: [
        { label: 'Lowest cell', value: `${worstPair.val.toFixed(1)}%` },
        { label: 'Target school', value: worstPair.school },
      ],
    });
  }

  // #2 Weakest skill system-wide
  if (weakestSkill && strongestSkill) {
    const gap = strongestSkill.val - weakestSkill.val;
    recs.push({
      id: 'rec-2',
      num: 2,
      category: 'what',
      title: `Reinforce ${weakestSkill.name} across the cohort`,
      valence: 'negative',
      severity: Math.round(Math.max(10, Math.min(100, 100 - weakestSkill.val))),
      summary: `${weakestSkill.name} averages ${weakestSkill.val.toFixed(1)}% — ${gap.toFixed(1)} percentage points below ${strongestSkill.name} (${strongestSkill.val.toFixed(1)}%).`,
      detail: `Because this gap holds across the filtered cohort, system-level lesson warmups and worked examples should center on ${weakestSkill.name} before branching into enrichment.`,
      navTab: 'dashboard',
      navKey: 'skills',
      evidenceKind: 'skillRanking',
      evidenceRows: {
        headers: ['Rank', 'Skill', 'Mean %'],
        rows: validSkillEntries.map((e, i) => [String(i + 1), e.name, `${e.val.toFixed(1)}%`]),
      },
      metrics: [
        { label: 'Weakest skill', value: `${weakestSkill.val.toFixed(1)}%` },
        { label: 'System spread', value: `${gap.toFixed(1)} pts` },
      ],
    });
  }

  // #3 Middle-third outperforming schools
  const midRes = computeOutperformingMiddleSchools(schools, thresholds.outperformMargin);
  if (midRes.rows.length > 0) {
    const topMid = midRes.rows[0];
    recs.push({
      id: 'rec-3',
      num: 3,
      category: 'where',
      title: `Study bright-spot practices at ${topMid.name}`,
      valence: 'positive',
      severity: Math.round(Math.max(15, Math.min(85, 45 + topMid.gap))),
      summary: `${topMid.name} sits in the middle-third total-score band yet achieves ${topMid.overallMean?.toFixed(1)}% skill average (${topMid.gap >= 0 ? '+' : ''}${topMid.gap.toFixed(1)} pts vs cohort mean).`,
      detail: `Middle-third schools that outperform expectations are realistic peer models because their classroom constraints closely match the majority of participating schools.`,
      navTab: 'dashboard',
      navKey: 'patterns',
      evidenceKind: 'outperformScatter',
      evidenceRows: {
        headers: ['School', 'Overall Skill %', 'Delta vs Mean', 'Students'],
        rows: midRes.rows.slice(0, 5).map((r) => [
          r.name,
          `${(r.overallMean ?? 0).toFixed(1)}%`,
          `${r.gap >= 0 ? '+' : ''}${r.gap.toFixed(1)} pts`,
          String(r.count),
        ]),
      },
      metrics: [
        { label: 'Top middle-third', value: `${(topMid.overallMean ?? 0).toFixed(1)}%` },
        { label: 'Margin threshold', value: `${thresholds.outperformMargin} pts` },
      ],
    });
  }

  // #4 Skill-bundling pair (strongest positive correlation)
  const corr = computeSkillCorrelations(skillMatrix);
  let bestPair: { a: string; b: string; r: number } | null = null;
  for (let i = 0; i < SKILLS.length; i++) {
    for (let j = i + 1; j < SKILLS.length; j++) {
      const r = corr[i][j];
      if (r !== null && (bestPair === null || r > bestPair.r)) {
        bestPair = { a: SKILLS[i], b: SKILLS[j], r };
      }
    }
  }
  if (bestPair) {
    recs.push({
      id: 'rec-4',
      num: 4,
      category: 'what',
      title: `Bundle ${bestPair.a} with ${bestPair.b} in lessons`,
      valence: 'positive',
      severity: Math.round(Math.max(20, Math.min(95, Math.abs(bestPair.r) * 100))),
      summary: `${bestPair.a} and ${bestPair.b} show the strongest positive link (r = ${bestPair.r.toFixed(2)}).`,
      detail: `Teaching tightly correlated skills together in multi-step tasks reinforces both concepts simultaneously and reduces instructional overhead.`,
      navTab: 'dashboard',
      navKey: 'patterns',
      evidenceKind: 'correlationMatrix',
      metrics: [
        { label: 'Pearson r', value: bestPair.r.toFixed(2) },
        { label: 'Threshold', value: thresholds.skillClusterThreshold.toFixed(2) },
      ],
    });
  }

  // #5 Grade / Standard priority
  if (roleCols.standard >= 0) {
    const byStd = new Map<string, number[]>();
    students.forEach((row, i) => {
      const label = (row[roleCols.standard] ?? '').trim() || '#NA';
      const arr = byStd.get(label);
      if (arr) arr.push(i);
      else byStd.set(label, [i]);
    });
    const stdRows = [...byStd.entries()]
      .map(([name, idxs]) => {
        const vals = idxs
          .flatMap((i) => skillMatrix[i] ?? [])
          .filter((v): v is number => v !== null && v !== undefined);
        const m = vals.length ? mean(vals) : null;
        return { name, count: idxs.length, meanVal: m };
      })
      .filter((r) => r.meanVal !== null)
      .sort((a, b) => (a.meanVal ?? 0) - (b.meanVal ?? 0));
    if (stdRows.length > 0) {
      const worst = stdRows[0];
      recs.push({
        id: 'rec-5',
        num: 5,
        category: 'where',
        title: `Focus support on Standard ${worst.name}`,
        valence: 'negative',
        severity: Math.round(Math.max(15, Math.min(95, 100 - (worst.meanVal ?? 50)))),
        summary: `Standard ${worst.name} posts the lowest average skill score at ${(worst.meanVal ?? 0).toFixed(1)}% (n=${worst.count}).`,
        detail: `Comparing standards highlights whether foundational concepts should be scaffolded earlier before students move up to harder Bebras problem tiers.`,
        navTab: 'dashboard',
        navKey: 'overall',
        evidenceKind: 'standardTable',
        evidenceRows: {
          headers: ['Standard', 'Students', 'Mean Skill %'],
          rows: stdRows.map((r) => [r.name, String(r.count), `${(r.meanVal ?? 0).toFixed(1)}%`]),
        },
      });
    }
  }

  // #6 District / State priority
  const regionCol = roleCols.district >= 0 ? roleCols.district : roleCols.state;
  const regionLabel = roleCols.district >= 0 ? 'District' : 'State';
  if (regionCol >= 0) {
    const byReg = new Map<string, number[]>();
    students.forEach((row, i) => {
      const label = (row[regionCol] ?? '').trim() || '#NA';
      const arr = byReg.get(label);
      if (arr) arr.push(i);
      else byReg.set(label, [i]);
    });
    const regRows = [...byReg.entries()]
      .map(([name, idxs]) => {
        const vals = idxs
          .map((i) => {
            const rs = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
            return rs.length ? mean(rs) : null;
          })
          .filter((v): v is number => v !== null);
        const below = vals.length ? (vals.filter((v) => v < thresholds.benchmark).length / vals.length) * 100 : 0;
        return { name, count: idxs.length, meanVal: vals.length ? mean(vals) : null, below };
      })
      .filter((r) => r.meanVal !== null)
      .sort((a, b) => (a.meanVal ?? 0) - (b.meanVal ?? 0));
    if (regRows.length > 0) {
      const worst = regRows[0];
      recs.push({
        id: 'rec-6',
        num: 6,
        category: 'where',
        title: `Direct ${regionLabel.toLowerCase()} outreach to ${worst.name}`,
        valence: 'negative',
        severity: Math.round(Math.max(15, Math.min(98, worst.below + 20))),
        summary: `${worst.name} averages ${(worst.meanVal ?? 0).toFixed(1)}% with ${worst.below.toFixed(1)}% of students below the ${thresholds.benchmark}% benchmark.`,
        detail: `Grouping support by ${regionLabel.toLowerCase()} makes teacher workshops and printed practice packs cheaper and easier to coordinate.`,
        navTab: 'dashboard',
        navKey: 'schools',
        evidenceKind: 'districtTable',
        evidenceRows: {
          headers: [regionLabel, 'Students', 'Mean %', `< ${thresholds.benchmark}%`],
          rows: regRows.map((r) => [r.name, String(r.count), `${(r.meanVal ?? 0).toFixed(1)}%`, `${r.below.toFixed(1)}%`]),
        },
      });
    }
  }

  // #7 Systemic vs localized weakness
  if (weakestSkill && schools.length > 1) {
    const vals = schools
      .map((s) => s.skillMeans[weakestSkill.idx])
      .filter((v): v is number => v !== null);
    const sd = stdDev(vals);
    const systemic = sd < 10;
    recs.push({
      id: 'rec-7',
      num: 7,
      category: 'why',
      title: systemic
        ? `${weakestSkill.name} weakness is systemic across schools`
        : `${weakestSkill.name} weakness varies sharply by school`,
      valence: systemic ? 'negative' : 'mixed',
      severity: Math.round(Math.max(20, Math.min(95, systemic ? 85 - weakestSkill.val * 0.4 : sd * 2.5))),
      summary: `Between-school spread (SD) on ${weakestSkill.name} is ${sd.toFixed(1)} percentage points across ${vals.length} schools.`,
      detail: systemic
        ? `A narrow spread means almost every school struggles similarly — adjust the shared curriculum and assessment scaffolding.`
        : `A wide spread means some schools already succeed on ${weakestSkill.name} — pair lower-scoring sites with top-performing peers.`,
      navTab: 'dashboard',
      navKey: 'schools',
      evidenceKind: 'schoolSkillHeatmap',
      metrics: [
        { label: 'School SD', value: `${sd.toFixed(1)} pts` },
        { label: 'Pattern', value: systemic ? 'Systemic' : 'Localized' },
      ],
    });
  }

  // #8 Strongest significant T-test finding
  const sigStats = ttestRuns.flatMap((run) =>
    run.stats.filter((s) => s.sig).map((s) => ({ runLabel: run.label, stat: s })),
  );
  if (sigStats.length > 0) {
    sigStats.sort((a, b) => Math.abs(b.stat.cohensD) - Math.abs(a.stat.cohensD));
    const top = sigStats[0];
    recs.push({
      id: 'rec-8',
      num: 8,
      category: 'why',
      title: `Largest group gap: ${top.stat.colLabel} (d = ${top.stat.cohensD.toFixed(2)})`,
      valence: 'mixed',
      severity: Math.round(Math.max(25, Math.min(98, Math.abs(top.stat.cohensD) * 70))),
      summary: `${top.stat.higherName} leads ${top.stat.lowerName} by ${top.stat.absDiff.toFixed(1)} pts on ${top.stat.colLabel} (${top.stat.recommended} p = ${top.stat.pValue < 0.001 ? '<0.001' : top.stat.pValue.toFixed(3)}, ${dLabel(top.stat.cohensD)} effect).`,
      detail: `From T-test run "${top.runLabel}". Use this gap to verify whether program rollout or cohort differences explain the performance split.`,
      navTab: 'ttest',
      navKey: 'ttest',
      evidenceKind: 'ttestTop',
      metrics: [
        { label: "Cohen's d", value: top.stat.cohensD.toFixed(2) },
        { label: 'p-value', value: top.stat.pValue < 0.001 ? '<0.001' : top.stat.pValue.toFixed(3) },
      ],
    });
  }

  // #9 Biggest skill-breadth jump
  const breadthBuckets = Array.from({ length: SKILLS.length + 1 }, () => [] as number[]);
  students.forEach((row, i) => {
    const tp = computeStudentTotalPercent(row, identifiedQuestions);
    if (tp === null) return;
    const masteredCount = (skillMatrix[i] ?? []).filter(
      (v) => v !== null && v !== undefined && v >= thresholds.masteryThreshold,
    ).length;
    breadthBuckets[masteredCount].push(tp);
  });
  let maxJump = { from: 0, to: 1, delta: -Infinity, fromMean: 0, toMean: 0 };
  for (let k = 0; k < SKILLS.length; k++) {
    const a = mean(breadthBuckets[k]);
    const b = mean(breadthBuckets[k + 1]);
    if (a !== null && b !== null && b - a > maxJump.delta) {
      maxJump = { from: k, to: k + 1, delta: b - a, fromMean: a, toMean: b };
    }
  }
  if (maxJump.delta > -Infinity) {
    recs.push({
      id: 'rec-9',
      num: 9,
      category: 'why',
      title: `Biggest payoff jump: ${maxJump.from} to ${maxJump.to} mastered skills`,
      valence: 'positive',
      severity: Math.round(Math.max(20, Math.min(90, maxJump.delta * 2.5))),
      summary: `Total score jumps by +${maxJump.delta.toFixed(1)} pts (from ${maxJump.fromMean.toFixed(1)}% to ${maxJump.toMean.toFixed(1)}%) when students move from ${maxJump.from} to ${maxJump.to} skills at or above ${thresholds.masteryThreshold}%.`,
      detail: `Moving near-threshold students over the mastery line at this step yields the largest average gain in overall problem-solving score.`,
      navTab: 'dashboard',
      navKey: 'patterns',
      evidenceKind: 'skillBreadth',
      metrics: [
        { label: 'Step jump', value: `+${maxJump.delta.toFixed(1)} pts` },
        { label: 'Threshold', value: `${thresholds.masteryThreshold}%` },
      ],
    });
  }

  // #10 Furthest below mastery threshold
  const masteryRates = SKILLS.map((name, j) => {
    const vals = skillMatrix.map((r) => r?.[j]).filter((v): v is number => v !== null && v !== undefined);
    const pctMastered = vals.length ? (vals.filter((v) => v >= thresholds.masteryThreshold).length / vals.length) * 100 : 0;
    const avg = vals.length ? mean(vals) ?? 0 : 0;
    return { name, pctMastered, avg, gapToThreshold: avg - thresholds.masteryThreshold };
  }).sort((a, b) => a.pctMastered - b.pctMastered);
  if (masteryRates.length > 0) {
    const lowest = masteryRates[0];
    recs.push({
      id: 'rec-10',
      num: 10,
      category: 'what',
      title: `Lowest mastery rate: ${lowest.name} (${lowest.pctMastered.toFixed(1)}%)`,
      valence: 'negative',
      severity: Math.round(Math.max(15, Math.min(100, 100 - lowest.pctMastered))),
      summary: `Only ${lowest.pctMastered.toFixed(1)}% of students reach the ${thresholds.masteryThreshold}% mastery threshold in ${lowest.name} (mean ${lowest.avg.toFixed(1)}%).`,
      detail: `Focus remediation blocks on moving students across the ${thresholds.masteryThreshold}% benchmark rather than raising already-high top scores.`,
      navTab: 'dashboard',
      navKey: 'mastery',
      evidenceKind: 'masteryGap',
      evidenceRows: {
        headers: ['Skill', 'Mean %', `>= ${thresholds.masteryThreshold}%`, 'Gap to Thr'],
        rows: masteryRates.map((m) => [
          m.name,
          `${m.avg.toFixed(1)}%`,
          `${m.pctMastered.toFixed(1)}%`,
          `${m.gapToThreshold >= 0 ? '+' : ''}${m.gapToThreshold.toFixed(1)}`,
        ]),
      },
    });
  }

  // #11 Most / least discriminating questions
  const discRows = computeQuestionDiscrimination(students, identifiedQuestions).filter((r) => r.discrim !== null);
  if (discRows.length >= 2) {
    discRows.sort((a, b) => (b.discrim ?? 0) - (a.discrim ?? 0));
    const bestQ = discRows[0];
    const worstQ = discRows[discRows.length - 1];
    recs.push({
      id: 'rec-11',
      num: 11,
      category: 'why',
      title: `Review item "${worstQ.q.name}" for low discrimination`,
      valence: (worstQ.discrim ?? 0) < 15 ? 'negative' : 'neutral',
      severity: Math.round(Math.max(20, Math.min(90, 90 - (worstQ.discrim ?? 0)))),
      summary: `"${bestQ.q.name}" separates top and bottom students best (+${(bestQ.discrim ?? 0).toFixed(1)} pts), while "${worstQ.q.name}" shows the smallest gap (${(worstQ.discrim ?? 0).toFixed(1)} pts).`,
      detail: `Low-discrimination questions often have confusing wording, a ceiling/floor effect, or an unintended clue — audit them before the next contest cycle.`,
      navTab: 'dashboard',
      navKey: 'tier',
      evidenceKind: 'questionDiscrim',
      evidenceRows: {
        headers: ['Question', 'Tier', 'Top 27% Med', 'Bottom 27% Med', 'Gap'],
        rows: [...discRows.slice(0, 2), ...discRows.slice(-2)].map((r) => [
          r.q.name,
          r.q.tier ?? '—',
          r.topMed !== null ? `${r.topMed.toFixed(0)}%` : '—',
          r.botMed !== null ? `${r.botMed.toFixed(0)}%` : '—',
          r.discrim !== null ? `${r.discrim.toFixed(1)} pts` : '—',
        ]),
      },
    });
  }

  // #12 & #20 School clusters (worst & best)
  const { groups: schoolClusters } = computeClusterGroups(schools, thresholds);
  if (schoolClusters.length >= 2) {
    const bestC = schoolClusters[0];
    const worstC = schoolClusters[schoolClusters.length - 1];
    const bestMean = mean(bestC.map((s) => s.overallMean).filter((v): v is number => v !== null)) ?? 0;
    const worstMean = mean(worstC.map((s) => s.overallMean).filter((v): v is number => v !== null)) ?? 0;

    recs.push({
      id: 'rec-12',
      num: 12,
      category: 'where',
      title: `Tailor intervention to lowest school cluster (${worstC.length} school${worstC.length > 1 ? 's' : ''})`,
      valence: 'negative',
      severity: Math.round(Math.max(20, Math.min(98, 100 - worstMean))),
      summary: `Cluster containing ${worstC.map((s) => s.name).slice(0, 3).join(', ')}${worstC.length > 3 ? '…' : ''} averages ${worstMean.toFixed(1)}% across skills.`,
      detail: `Schools clustered together share a similar skill profile, so one shared coaching playbook can serve the whole group efficiently.`,
      navTab: 'dashboard',
      navKey: 'clusters',
      evidenceKind: 'clusterTable',
      metrics: [
        { label: 'Cluster mean', value: `${worstMean.toFixed(1)}%` },
        { label: 'Schools', value: String(worstC.length) },
      ],
    });

    recs.push({
      id: 'rec-20',
      num: 20,
      category: 'where',
      title: `Benchmark leading school cluster (${bestC.length} school${bestC.length > 1 ? 's' : ''})`,
      valence: 'positive',
      severity: Math.round(Math.max(15, Math.min(80, bestMean))),
      summary: `Top cluster (${bestC.map((s) => s.name).slice(0, 3).join(', ')}${bestC.length > 3 ? '…' : ''}) averages ${bestMean.toFixed(1)}% — ${(bestMean - worstMean).toFixed(1)} pts above the lowest cluster.`,
      detail: `Interview teachers in this cluster about pacing, practice routines, and how they debrief wrong answers.`,
      navTab: 'dashboard',
      navKey: 'clusters',
      evidenceKind: 'clusterTable',
      metrics: [
        { label: 'Cluster mean', value: `${bestMean.toFixed(1)}%` },
        { label: 'Spread vs lowest', value: `+${(bestMean - worstMean).toFixed(1)} pts` },
      ],
    });
  }

  // #13 Skills co-improving with weakest skill
  if (weakestSkill) {
    const partners = SKILLS.map((name, j) => ({ name, r: corr[weakestSkill.idx][j] }))
      .filter((p) => p.name !== weakestSkill.name && p.r !== null)
      .sort((a, b) => (b.r ?? 0) - (a.r ?? 0));
    if (partners.length > 0) {
      const topPartner = partners[0];
      recs.push({
        id: 'rec-13',
        num: 13,
        category: 'what',
        title: `Pair ${weakestSkill.name} practice with ${topPartner.name}`,
        valence: 'positive',
        severity: Math.round(Math.max(20, Math.min(85, Math.abs(topPartner.r ?? 0) * 90))),
        summary: `Among all skills, ${topPartner.name} moves most closely with ${weakestSkill.name} (r = ${(topPartner.r ?? 0).toFixed(2)}).`,
        detail: `Using a student's stronger correlated skill as a bridge helps scaffold weaker ${weakestSkill.name} reasoning.`,
        navTab: 'dashboard',
        navKey: 'patterns',
        evidenceKind: 'correlationMatrix',
        evidenceRows: {
          headers: ['Partner Skill', `Correlation w/ ${weakestSkill.name}`],
          rows: partners.slice(0, 4).map((p) => [p.name, (p.r ?? 0).toFixed(2)]),
        },
      });
    }
  }

  // #14 Weakest CDM item IDI
  if (cdmResult && cdmResult.itemsUsed.length > 0) {
    const itemStats = cdmResult.itemsUsed.map((q, j) => {
      const s = cdmResult.s[j] ?? 0;
      const g = cdmResult.g[j] ?? 0;
      return { name: q.name, tier: q.tier ?? '—', s, g, idi: 1 - s - g };
    }).sort((a, b) => a.idi - b.idi);
    const worst = itemStats[0];
    recs.push({
      id: 'rec-14',
      num: 14,
      category: 'why',
      title: `Audit CDM item "${worst.name}" (IDI = ${worst.idi.toFixed(2)})`,
      valence: worst.idi < 0.2 ? 'negative' : 'neutral',
      severity: Math.round(Math.max(20, Math.min(95, (1 - worst.idi) * 80))),
      summary: `"${worst.name}" has the weakest item discrimination index (slip=${worst.s.toFixed(2)}, guess=${worst.g.toFixed(2)}, IDI=${worst.idi.toFixed(2)}).`,
      detail: `Items with high slip or guessing contribute noisy skill mastery estimates under the DINA model. Verify the answer key and Q-matrix tags.`,
      navTab: 'cdm',
      navKey: 'cdm',
      evidenceKind: 'cdmItems',
      evidenceRows: {
        headers: ['Question', 'Slip (s)', 'Guess (g)', 'IDI (1-s-g)'],
        rows: itemStats.slice(0, 5).map((r) => [r.name, r.s.toFixed(3), r.g.toFixed(3), r.idi.toFixed(3)]),
      },
    });
  }

  // #15 Q-matrix trustworthiness
  if (compareQInfo && compareQInfo.totalCells > 0) {
    const agreePct = (compareQInfo.unanimousCount / compareQInfo.totalCells) * 100;
    recs.push({
      id: 'rec-15',
      num: 15,
      category: 'why',
      title:
        compareQInfo.disputedCount > 0
          ? `Resolve ${compareQInfo.disputedCount} Q-matrix tag disagreement${compareQInfo.disputedCount > 1 ? 's' : ''}`
          : 'Q-matrix frameworks are in full agreement',
      valence: compareQInfo.disputedCount > 0 ? 'mixed' : 'positive',
      severity: Math.round(Math.max(15, Math.min(95, 100 - agreePct + (compareQInfo.disputedCount > 0 ? 35 : 0)))),
      summary: `Candidate frameworks agree on ${agreePct.toFixed(1)}% of question-skill tags (${compareQInfo.unanimousCount}/${compareQInfo.totalCells} cells across ${compareQInfo.questionCount} questions).`,
      detail:
        compareQInfo.disputedCount > 0
          ? `Unresolved disagreements directly shift mastery rates. Use majority vote or response-data resolution before finalizing reports.`
          : `Consistent expert tagging increases confidence in both descriptive skill percentages and CDM mastery estimates.`,
      navTab: 'cdm',
      navKey: 'compareq',
      evidenceKind: 'compareQ',
      metrics: [
        { label: 'Agreement', value: `${agreePct.toFixed(1)}%` },
        { label: 'Disputed cells', value: String(compareQInfo.disputedCount) },
      ],
    });
  }

  // #16 Slope chart widest gap growth
  let widestSlope: { skill: string; b0: number; b9: number; growth: number } | null = null;
  SKILLS.forEach((name, j) => {
    const band0: number[] = [];
    const band9: number[] = [];
    students.forEach((row, i) => {
      const tp = computeStudentTotalPercent(row, identifiedQuestions);
      const sv = skillMatrix[i]?.[j];
      if (tp === null || sv === null || sv === undefined) return;
      const b = abilityBandIndex(tp);
      if (b <= 2) band0.push(sv);
      if (b >= 7) band9.push(sv);
    });
    const m0 = mean(band0);
    const m9 = mean(band9);
    if (m0 !== null && m9 !== null) {
      const growth = m9 - m0;
      if (!widestSlope || growth > widestSlope.growth) {
        widestSlope = { skill: name, b0: m0, b9: m9, growth };
      }
    }
  });
  if (widestSlope) {
    const ws: { skill: string; b0: number; b9: number; growth: number } = widestSlope;
    recs.push({
      id: 'rec-16',
      num: 16,
      category: 'why',
      title: `Widest ability-band spread in ${ws.skill}`,
      valence: 'mixed',
      severity: Math.round(Math.max(20, Math.min(90, ws.growth))),
      summary: `${ws.skill} rises from ${ws.b0.toFixed(1)}% among lower-band students to ${ws.b9.toFixed(1)}% among top-band students (+${ws.growth.toFixed(1)} pts).`,
      detail: `Skills with steep ability slopes strongly differentiate struggling and advanced learners — consider tiered scaffolding.`,
      navTab: 'dashboard',
      navKey: 'tier',
      evidenceKind: 'slopeGap',
      metrics: [
        { label: 'Bottom-band avg', value: `${ws.b0.toFixed(1)}%` },
        { label: 'Top-band avg', value: `${ws.b9.toFixed(1)}%` },
      ],
    });
  }

  // #17 Most left-skewed skill/tier decile
  let mostSkew: { skill: string; tier: TierName; lowPct: number; n: number } | null = null;
  TIER_ORDER.forEach((tier) => {
    SKILLS.forEach((skill, j) => {
      const vals = tierPercents
        .map((tp) => tp[tier][j])
        .filter((v): v is number => v !== null);
      if (vals.length < 5) return;
      const lowShare = (vals.filter((v) => decileBinIndex(v) <= 2).length / vals.length) * 100;
      if (!mostSkew || lowShare > mostSkew.lowPct) {
        mostSkew = { skill, tier, lowPct: lowShare, n: vals.length };
      }
    });
  });
  if (mostSkew) {
    const ms: { skill: string; tier: TierName; lowPct: number; n: number } = mostSkew;
    recs.push({
      id: 'rec-17',
      num: 17,
      category: 'why',
      title: `Bottom-heavy distribution on ${ms.skill} (${ms.tier})`,
      valence: 'negative',
      severity: Math.round(Math.max(20, Math.min(95, ms.lowPct))),
      summary: `${ms.lowPct.toFixed(1)}% of students score in the bottom three deciles (0–30%) on ${ms.tier}-tier ${ms.skill} items.`,
      detail: `A floor-heavy distribution signals that students are missing prerequisites needed for ${ms.tier} questions in this skill.`,
      navTab: 'dashboard',
      navKey: 'tier',
      evidenceKind: 'decileSkew',
      metrics: [
        { label: 'In 0–30% deciles', value: `${ms.lowPct.toFixed(1)}%` },
        { label: 'Tier', value: ms.tier },
      ],
    });
  }

  // #18 Steepest Easy-to-Hard drop-off
  const tierDrops = SKILLS.map((name, j) => {
    const easy = mean(tierPercents.map((t) => t.Easy[j]).filter((v): v is number => v !== null));
    const hard = mean(tierPercents.map((t) => t.Hard[j]).filter((v): v is number => v !== null));
    return { name, easy, hard, drop: easy !== null && hard !== null ? easy - hard : null };
  })
    .filter((d): d is { name: (typeof SKILLS)[number]; easy: number; hard: number; drop: number } => d.drop !== null)
    .sort((a, b) => b.drop - a.drop);
  if (tierDrops.length > 0) {
    const steepest = tierDrops[0];
    recs.push({
      id: 'rec-18',
      num: 18,
      category: 'what',
      title: `Bridge the Easy-to-Hard cliff in ${steepest.name}`,
      valence: 'negative',
      severity: Math.round(Math.max(20, Math.min(95, Math.abs(steepest.drop) * 1.4))),
      summary: `${steepest.name} shifts from ${steepest.easy.toFixed(1)}% on Easy items to ${steepest.hard.toFixed(1)}% on Hard items (${steepest.drop >= 0 ? '-' : '+'}${Math.abs(steepest.drop).toFixed(1)} pts).`,
      detail: `Insert medium-difficulty transition problems so students keep applying ${steepest.name} when negative marking kicks in on Hard items.`,
      navTab: 'dashboard',
      navKey: 'tier',
      evidenceKind: 'tierDrop',
      evidenceRows: {
        headers: ['Skill', 'Easy %', 'Hard %', 'Change'],
        rows: tierDrops.slice(0, 5).map((d) => [
          d.name,
          `${d.easy.toFixed(1)}%`,
          `${d.hard.toFixed(1)}%`,
          `${d.drop >= 0 ? '-' : '+'}${Math.abs(d.drop).toFixed(1)} pts`,
        ]),
      },
    });
  }

  // #19 Tipping point in 10-band progression
  const bandMeans = Array.from({ length: 10 }, (_, b) => {
    const vals: number[] = [];
    students.forEach((row, i) => {
      const tp = computeStudentTotalPercent(row, identifiedQuestions);
      if (tp !== null && abilityBandIndex(tp) === b) {
        const rs = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
        const m = mean(rs);
        if (m !== null) vals.push(m);
      }
    });
    return { band: b, label: `${b * 10}–${b === 9 ? 100 : b * 10 + 9}%`, meanVal: mean(vals), n: vals.length };
  });
  let tipping: { from: string; to: string; delta: number } | null = null;
  for (let b = 0; b < 9; b++) {
    const a = bandMeans[b].meanVal;
    const c = bandMeans[b + 1].meanVal;
    if (a !== null && c !== null && (!tipping || c - a > tipping.delta)) {
      tipping = { from: bandMeans[b].label, to: bandMeans[b + 1].label, delta: c - a };
    }
  }
  if (tipping) {
    recs.push({
      id: 'rec-19',
      num: 19,
      category: 'why',
      title: `Performance accelerates between ${tipping.from} and ${tipping.to}`,
      valence: 'positive',
      severity: Math.round(Math.max(15, Math.min(85, tipping.delta * 2.5))),
      summary: `Average skill score steps up +${tipping.delta.toFixed(1)} pts moving from total-score band ${tipping.from} into ${tipping.to}.`,
      detail: `Identifying where scores inflect helps pinpoint the readiness level needed before students unlock multi-step computational thinking tasks.`,
      navTab: 'dashboard',
      navKey: 'tier',
      evidenceKind: 'tippingPoint',
      metrics: [
        { label: 'Inflection jump', value: `+${tipping.delta.toFixed(1)} pts` },
        { label: 'Band transition', value: `${tipping.from} → ${tipping.to}` },
      ],
    });
  }

  return recs.sort((a, b) => b.severity - a.severity);
}

/** Build a clean school dendrogram helper used by DashboardTab cluster view. */
export function buildSchoolDendrogram(schools: SchoolAggregate[], metric: ThresholdSettings['schoolClusterMetric'], masteryThreshold: number) {
  const names = schools.map((s) => s.name);
  const distFn = (i: number, j: number): number | null => {
    const a = schools[i].skillMeans;
    const b = schools[j].skillMeans;
    if (metric === 'euclidean') {
      let sumSq = 0;
      let k = 0;
      for (let s = 0; s < SKILLS.length; s++) {
        if (a[s] !== null && b[s] !== null) {
          sumSq += (a[s]! - b[s]!) ** 2;
          k++;
        }
      }
      return k > 0 ? Math.sqrt(sumSq) : null;
    }
    if (metric === 'hamming') {
      let diff = 0;
      let k = 0;
      for (let s = 0; s < SKILLS.length; s++) {
        if (a[s] !== null && b[s] !== null) {
          if ((a[s]! >= masteryThreshold ? 1 : 0) !== (b[s]! >= masteryThreshold ? 1 : 0)) diff++;
          k++;
        }
      }
      return k > 0 ? diff : null;
    }
    let sumAbs = 0;
    let k = 0;
    for (let s = 0; s < SKILLS.length; s++) {
      if (a[s] !== null && b[s] !== null) {
        sumAbs += Math.abs(a[s]! - b[s]!);
        k++;
      }
    }
    return k > 0 ? sumAbs / k : null;
  };
  return hierarchicalCluster(names, distFn);
}
