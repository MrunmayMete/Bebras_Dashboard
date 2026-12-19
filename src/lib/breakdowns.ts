import {
  SKILLS,
  type MatchedQuestion,
  type RoleColumns,
  type RoleKey,
} from './types';
import { computeStudentTotalPercent } from './parser';
import { mean, median, stdDev } from './stats';

export type BreakdownDimension = 'category' | 'language' | 'gender' | 'skill' | 'geography';
export type GeographyLevel = 'state' | 'district' | 'school';

export interface DimensionGroupStat {
  name: string;
  count: number;
  sharePct: number;
  overallSkillMean: number | null;
  totalMean: number | null;
  medianTotal: number | null;
  belowBenchmarkPct: number;
  masteryPct: number;
  skillMeans: (number | null)[];
  strongestSkill: { name: string; value: number } | null;
  weakestSkill: { name: string; value: number } | null;
}

export interface DimensionBreakdownResult {
  dimension: Exclude<BreakdownDimension, 'skill'>;
  columnIndex: number;
  columnLabel: string;
  groups: DimensionGroupStat[];
  spreadPts: number | null;
  leader: DimensionGroupStat | null;
  laggard: DimensionGroupStat | null;
  note: string | null;
}

export interface SkillCrossTabRow {
  skill: string;
  overallMean: number | null;
  medianVal: number | null;
  sd: number;
  masteryPct: number;
  belowBenchmarkPct: number;
  byGroup: (number | null)[];
}

export function resolveDimensionColumn(
  dimension: Exclude<BreakdownDimension, 'skill'>,
  geographyLevel: GeographyLevel,
  roleCols: RoleColumns,
): { col: number; label: string; roleKey: RoleKey } {
  if (dimension === 'category') {
    return { col: roleCols.group, label: 'Category', roleKey: 'group' };
  }
  if (dimension === 'language') {
    return { col: roleCols.language, label: 'Language', roleKey: 'language' };
  }
  if (dimension === 'gender') {
    return { col: roleCols.gender, label: 'Gender', roleKey: 'gender' };
  }
  if (geographyLevel === 'state') {
    return { col: roleCols.state, label: 'State', roleKey: 'state' };
  }
  if (geographyLevel === 'district') {
    return { col: roleCols.district, label: 'District', roleKey: 'district' };
  }
  return { col: roleCols.school, label: 'School Name', roleKey: 'school' };
}

export function normalizeCategoryLabel(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '#NA';
  const low = cleaned.toLowerCase();
  if (low.includes('brahmagupta') || low.includes('bramhagupta')) return 'Brahmagupta';
  if (low.includes('bhaskara')) return 'Bhaskara';
  return cleaned;
}

export function normalizeGenderLabel(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '#NA';
  const low = cleaned.toLowerCase();
  if (low === 'f' || low === 'female' || low === 'girl') return 'Female';
  if (low === 'm' || low === 'male' || low === 'boy') return 'Male';
  return cleaned;
}

export function computeDimensionBreakdown(
  students: string[][],
  skillMatrix: (number | null)[][],
  identifiedQuestions: MatchedQuestion[],
  roleCols: RoleColumns,
  dimension: Exclude<BreakdownDimension, 'skill'>,
  benchmark: number,
  masteryThreshold: number,
  geographyLevel: GeographyLevel = 'district',
  rawHeader: string[] = [],
): DimensionBreakdownResult {
  const { col, label } = resolveDimensionColumn(dimension, geographyLevel, roleCols);
  const colHeader = col >= 0 && rawHeader[col] ? rawHeader[col] : label;

  if (col < 0 || students.length === 0) {
    return {
      dimension,
      columnIndex: col,
      columnLabel: colHeader,
      groups: [],
      spreadPts: null,
      leader: null,
      laggard: null,
      note:
        col < 0
          ? `No "${label}" column was detected in the active raw dataset. Map it manually in Processing Log → Column mapping overrides.`
          : 'No students match the active filters.',
    };
  }

  const buckets = new Map<string, number[]>();
  students.forEach((row, i) => {
    const raw = String(row[col] ?? '').trim();
    const key =
      dimension === 'category'
        ? normalizeCategoryLabel(raw)
        : dimension === 'gender'
          ? normalizeGenderLabel(raw)
          : raw || '#NA';
    const arr = buckets.get(key);
    if (arr) arr.push(i);
    else buckets.set(key, [i]);
  });

  const groups: DimensionGroupStat[] = [];
  buckets.forEach((indices, name) => {
    const skillMeans = SKILLS.map((_, j) => {
      const vals = indices
        .map((i) => skillMatrix[i]?.[j])
        .filter((v): v is number => v !== null && v !== undefined);
      return vals.length ? mean(vals) : null;
    });
    const validSkills = skillMeans
      .map((v, idx) => ({ name: SKILLS[idx], value: v }))
      .filter((x): x is { name: (typeof SKILLS)[number]; value: number } => x.value !== null);

    const studentSkillAvgs: number[] = [];
    let belowCount = 0;
    let masteredCount = 0;
    indices.forEach((i) => {
      const vals = (skillMatrix[i] ?? []).filter((v): v is number => v !== null && v !== undefined);
      if (vals.length === 0) return;
      const avg = mean(vals) ?? 0;
      studentSkillAvgs.push(avg);
      if (avg < benchmark) belowCount++;
      if (avg >= masteryThreshold) masteredCount++;
    });

    const totals = indices
      .map((i) => computeStudentTotalPercent(students[i], identifiedQuestions))
      .filter((v): v is number => v !== null);

    const sortedSkills = [...validSkills].sort((a, b) => b.value - a.value);

    groups.push({
      name,
      count: indices.length,
      sharePct: students.length > 0 ? (indices.length / students.length) * 100 : 0,
      overallSkillMean: validSkills.length ? mean(validSkills.map((s) => s.value)) : null,
      totalMean: totals.length ? mean(totals) : null,
      medianTotal: totals.length ? median(totals) : null,
      belowBenchmarkPct: studentSkillAvgs.length ? (belowCount / studentSkillAvgs.length) * 100 : 0,
      masteryPct: studentSkillAvgs.length ? (masteredCount / studentSkillAvgs.length) * 100 : 0,
      skillMeans,
      strongestSkill: sortedSkills[0] ?? null,
      weakestSkill: sortedSkills[sortedSkills.length - 1] ?? null,
    });
  });

  groups.sort((a, b) => (b.overallSkillMean ?? -1) - (a.overallSkillMean ?? -1));
  const ranked = groups.filter((g) => g.overallSkillMean !== null);
  const leader = ranked[0] ?? null;
  const laggard = ranked.length > 1 ? ranked[ranked.length - 1] : null;
  const spreadPts =
    leader && laggard && leader.overallSkillMean !== null && laggard.overallSkillMean !== null
      ? leader.overallSkillMean - laggard.overallSkillMean
      : null;

  return {
    dimension,
    columnIndex: col,
    columnLabel: colHeader,
    groups,
    spreadPts,
    leader,
    laggard,
    note:
      groups.length === 1 && groups[0].name === '#NA'
        ? `All values in "${colHeader}" are blank.`
        : null,
  };
}

export function computeSkillCrossTab(
  skillMatrix: (number | null)[][],
  groupBreakdown: DimensionBreakdownResult,
  benchmark: number,
  masteryThreshold: number,
): SkillCrossTabRow[] {
  return SKILLS.map((skill, j) => {
    const vals = skillMatrix
      .map((r) => r?.[j])
      .filter((v): v is number => v !== null && v !== undefined);
    return {
      skill,
      overallMean: vals.length ? mean(vals) : null,
      medianVal: vals.length ? median(vals) : null,
      sd: vals.length ? stdDev(vals) : 0,
      masteryPct: vals.length ? (vals.filter((v) => v >= masteryThreshold).length / vals.length) * 100 : 0,
      belowBenchmarkPct: vals.length ? (vals.filter((v) => v < benchmark).length / vals.length) * 100 : 0,
      byGroup: groupBreakdown.groups.map((g) => g.skillMeans[j]),
    };
  });
}
