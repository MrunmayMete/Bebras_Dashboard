import { schoolLabel } from './parser';
import { mean } from './stats';
import { SKILLS, type MasterySource, type RoleColumns, type SkillName } from './types';

export type ThresholdCategory = 'Decision cutoff' | 'Analytical' | 'Statistical' | 'Preprocessing';

export interface ThresholdDefinition {
  id:
    | 'benchmark'
    | 'masteryThreshold'
    | 'schoolCluster'
    | 'skillClusterThreshold'
    | 'outperformMargin'
    | 'cdmBinarizeRule';
  number: string;
  name: string;
  category: ThresholdCategory;
  measures: string;
  usedIn: string;
  changingEffect: string;
}

export const THRESHOLD_DEFINITIONS: readonly ThresholdDefinition[] = [
  {
    id: 'benchmark',
    number: '1',
    name: 'Support benchmark',
    category: 'Decision cutoff',
    measures:
      'Reference percentage level for overall cohort, school, and group performance comparisons.',
    usedIn:
      'Students needing support roster (overall mean check), School-level performance, Breakdowns, Skill rankings (< benchmark % column), and Recommendations.',
    changingEffect:
      'Raising it flags more students and schools as below the comparison benchmark; lowering it narrows the flagged list. It does not change individual skill mastery classification.',
  },
  {
    id: 'masteryThreshold',
    number: '2',
    name: 'Mastery threshold',
    category: 'Decision cutoff',
    measures:
      'Individual student cutoff for classifying a skill score (or DINA posterior mastery probability) as meeting mastery.',
    usedIn:
      'Skill strengths & weaknesses web graph, Mastery Overview, Skill Transition Network (conditional mastery), Student Support low-skill identification, Breakdowns, Hamming school clustering, and CDM mastery summaries.',
    changingEffect:
      'Raising it reduces % meeting mastery, increases % below threshold, flags more specific low skills per student, and updates conditional mastery probabilities.',
  },
  {
    id: 'schoolCluster',
    number: '3',
    name: 'School similarity clustering',
    category: 'Analytical',
    measures:
      'Distance metric and maximum merge cutoff used to group schools with similar 8-skill profiles.',
    usedIn:
      'Cluster analysis table, cluster radar profile cards, and school cluster CSV export.',
    changingEffect:
      'Larger distance cutoffs merge more schools into fewer, broader clusters; smaller cutoffs split schools into tighter, more specific groups. Hamming uses the Mastery threshold to binarize each school skill mean first.',
  },
  {
    id: 'skillClusterThreshold',
    number: '4',
    name: 'Skill correlation threshold',
    category: 'Statistical',
    measures:
      'Minimum absolute Pearson correlation (|r|) required to draw an undirected link between two skills.',
    usedIn:
      'Learning patterns skill correlation network graph.',
    changingEffect:
      'Lowering it displays weaker linear relationships (more edges); raising it retains only stronger co-varying skill pairs. It does not alter the underlying correlation matrix values.',
  },
  {
    id: 'outperformMargin',
    number: '5',
    name: 'Outperformance margin',
    category: 'Analytical',
    measures:
      'Percentage points above the cohort average skill score needed to highlight a middle-third school as a bright spot.',
    usedIn:
      'Learning patterns middle-third schools scatter plot and Recommendations bright-spot findings.',
    changingEffect:
      'Raising it makes bright-spot identification stricter so fewer schools are highlighted; lowering it highlights more schools near the average.',
  },
  {
    id: 'cdmBinarizeRule',
    number: '6',
    name: 'CDM binarization rule',
    category: 'Preprocessing',
    measures:
      'Rule converting raw item scores into binary 0/1 responses (or missing) prior to fitting the DINA cognitive diagnosis model.',
    usedIn:
      'CDM Model Studio estimation inputs and CDM provenance signatures.',
    changingEffect:
      'Changing it invalidates any prior CDM run (marking it stale) until DINA is re-estimated, because slip, guess, and posterior mastery probabilities depend directly on the binary response matrix.',
  },
] as const;

export function getMasterySourceLabel(source: MasterySource): string {
  return source === 'cdm' ? 'DINA posterior probability' : 'observed skill score';
}

export type SkillMasteryStatus =
  | 'Majority meeting'
  | 'Split'
  | 'Below majority'
  | 'Insufficient data'
  | 'No observations';

export interface SkillMasteryInsight {
  skill: SkillName;
  idx: number;
  totalStudents: number;
  observedCount: number;
  missingCount: number;
  metCount: number;
  belowCount: number;
  metPct: number | null;
  belowPct: number | null;
  mean: number | null;
  status: SkillMasteryStatus;
  insightSentence: string;
}

export function computeSkillMasteryInsights(
  skillMatrix: (number | null)[][],
  masteryThreshold: number,
  masterySource: MasterySource,
  minSupport = 5,
): SkillMasteryInsight[] {
  const sourceLabel = getMasterySourceLabel(masterySource);
  const totalStudents = skillMatrix.length;

  return SKILLS.map((skill, idx) => {
    const vals: number[] = [];
    let missingCount = 0;

    for (let i = 0; i < totalStudents; i++) {
      const v = skillMatrix[i]?.[idx];
      if (v === null || v === undefined || Number.isNaN(v)) {
        missingCount++;
      } else {
        vals.push(v);
      }
    }

    const observedCount = vals.length;
    if (observedCount === 0) {
      return {
        skill,
        idx,
        totalStudents,
        observedCount: 0,
        missingCount,
        metCount: 0,
        belowCount: 0,
        metPct: null,
        belowPct: null,
        mean: null,
        status: 'No observations' as const,
        insightSentence: `No observed ${sourceLabel} values are available for ${skill} (${missingCount} missing).`,
      };
    }

    const metCount = vals.filter((v) => v >= masteryThreshold).length;
    const belowCount = observedCount - metCount;
    const metPct = (metCount / observedCount) * 100;
    const belowPct = (belowCount / observedCount) * 100;
    const avg = mean(vals);
    const missingNote = missingCount > 0 ? `; ${missingCount} missing excluded` : '';

    let status: SkillMasteryStatus;
    let insightSentence: string;

    if (observedCount < minSupport) {
      status = 'Insufficient data';
      insightSentence = `Only ${observedCount} observed student${observedCount === 1 ? '' : 's'} for ${skill} (${metCount}/${observedCount} at or above ${masteryThreshold}%; ${belowCount}/${observedCount} below${missingNote}), so mastery status is inconclusive.`;
    } else if (metPct >= 60) {
      status = 'Majority meeting';
      insightSentence = `${metPct.toFixed(1)}% (${metCount}/${observedCount}) meet the ${masteryThreshold}% ${sourceLabel} cutoff while ${belowPct.toFixed(1)}% (${belowCount}/${observedCount}) fall below${missingNote}.`;
    } else if (metPct >= 40) {
      status = 'Split';
      insightSentence = `Results are closely divided at the ${masteryThreshold}% ${sourceLabel} cutoff: ${metPct.toFixed(1)}% (${metCount}/${observedCount}) meet it and ${belowPct.toFixed(1)}% (${belowCount}/${observedCount}) fall below${missingNote}.`;
    } else {
      status = 'Below majority';
      insightSentence = `${belowPct.toFixed(1)}% (${belowCount}/${observedCount}) fall below the ${masteryThreshold}% ${sourceLabel} cutoff, with ${metPct.toFixed(1)}% (${metCount}/${observedCount}) meeting it${missingNote}.`;
    }

    return {
      skill,
      idx,
      totalStudents,
      observedCount,
      missingCount,
      metCount,
      belowCount,
      metPct,
      belowPct,
      mean: avg,
      status,
      insightSentence,
    };
  });
}

export type TransitionStatus =
  | 'observed'
  | 'zero_transitions'
  | 'insufficient_data'
  | 'no_source_mastery';

export interface SkillTransitionEdge {
  fromIdx: number;
  toIdx: number;
  fromSkill: SkillName;
  toSkill: SkillName;
  /** Students with non-null values on both fromSkill and toSkill. */
  jointObserved: number;
  /** Students in jointObserved who meet the threshold on fromSkill (denominator). */
  sourceMet: number;
  /** Students in jointObserved who meet the threshold on both skills (numerator). */
  bothMet: number;
  /** P(toSkill >= threshold | fromSkill >= threshold); null when sourceMet === 0. */
  probability: number | null;
  /** Marginal P(toSkill >= threshold) across jointObserved for comparison. */
  targetMarginalInJoint: number | null;
  /** Probability lift: conditional - marginal in jointObserved. */
  lift: number | null;
  status: TransitionStatus;
}

export interface SkillTransitionSummary {
  skill: SkillName;
  idx: number;
  observedCount: number;
  missingCount: number;
  metCount: number;
  marginalPct: number | null;
  strongestOutgoing: SkillTransitionEdge | null;
  strongestIncoming: SkillTransitionEdge | null;
  zeroTransitionCount: number;
  insufficientCount: number;
  insightSentence: string;
}

export interface SkillTransitionNetwork {
  threshold: number;
  minSupport: number;
  totalStudents: number;
  matrix: (SkillTransitionEdge | null)[][];
  edges: SkillTransitionEdge[];
  perSkill: SkillTransitionSummary[];
}

export function computeSkillTransitionNetwork(
  skillMatrix: (number | null)[][],
  masteryThreshold: number,
  minSupport = 5,
): SkillTransitionNetwork {
  const totalStudents = skillMatrix.length;
  const nSkills = SKILLS.length;
  const matrix: (SkillTransitionEdge | null)[][] = Array.from({ length: nSkills }, () =>
    Array.from({ length: nSkills }, () => null),
  );
  const edges: SkillTransitionEdge[] = [];

  for (let a = 0; a < nSkills; a++) {
    for (let b = 0; b < nSkills; b++) {
      if (a === b) continue;
      let jointObserved = 0;
      let sourceMet = 0;
      let targetMetInJoint = 0;
      let bothMet = 0;

      for (let i = 0; i < totalStudents; i++) {
        const va = skillMatrix[i]?.[a];
        const vb = skillMatrix[i]?.[b];
        if (
          va === null ||
          va === undefined ||
          Number.isNaN(va) ||
          vb === null ||
          vb === undefined ||
          Number.isNaN(vb)
        ) {
          continue;
        }
        jointObserved++;
        const aMet = va >= masteryThreshold;
        const bMet = vb >= masteryThreshold;
        if (bMet) targetMetInJoint++;
        if (aMet) {
          sourceMet++;
          if (bMet) bothMet++;
        }
      }

      const probability = sourceMet > 0 ? bothMet / sourceMet : null;
      const targetMarginalInJoint = jointObserved > 0 ? targetMetInJoint / jointObserved : null;
      const lift =
        probability !== null && targetMarginalInJoint !== null
          ? probability - targetMarginalInJoint
          : null;

      let status: TransitionStatus;
      if (sourceMet === 0) {
        status = 'no_source_mastery';
      } else if (sourceMet < minSupport) {
        status = 'insufficient_data';
      } else if (bothMet === 0) {
        status = 'zero_transitions';
      } else {
        status = 'observed';
      }

      const edge: SkillTransitionEdge = {
        fromIdx: a,
        toIdx: b,
        fromSkill: SKILLS[a],
        toSkill: SKILLS[b],
        jointObserved,
        sourceMet,
        bothMet,
        probability,
        targetMarginalInJoint,
        lift,
        status,
      };
      matrix[a][b] = edge;
      edges.push(edge);
    }
  }

  const perSkill: SkillTransitionSummary[] = SKILLS.map((skill, idx) => {
    let observedCount = 0;
    let missingCount = 0;
    let metCount = 0;
    for (let i = 0; i < totalStudents; i++) {
      const v = skillMatrix[i]?.[idx];
      if (v === null || v === undefined || Number.isNaN(v)) {
        missingCount++;
      } else {
        observedCount++;
        if (v >= masteryThreshold) metCount++;
      }
    }
    const marginalPct = observedCount > 0 ? (metCount / observedCount) * 100 : null;

    const outgoing = matrix[idx].filter((e): e is SkillTransitionEdge => e !== null);
    const incoming = matrix
      .map((row) => row[idx])
      .filter((e): e is SkillTransitionEdge => e !== null);

    const validOut = outgoing
      .filter((e) => e.status === 'observed' && e.probability !== null)
      .sort((x, y) => {
        const diff = (y.probability ?? 0) - (x.probability ?? 0);
        if (Math.abs(diff) > 1e-9) return diff;
        return y.sourceMet - x.sourceMet;
      });
    const validIn = incoming
      .filter((e) => e.status === 'observed' && e.probability !== null)
      .sort((x, y) => {
        const diff = (y.probability ?? 0) - (x.probability ?? 0);
        if (Math.abs(diff) > 1e-9) return diff;
        return y.sourceMet - x.sourceMet;
      });

    const strongestOutgoing = validOut[0] ?? null;
    const strongestIncoming = validIn[0] ?? null;
    const zeroTransitionCount = outgoing.filter((e) => e.status === 'zero_transitions').length;
    const insufficientCount = outgoing.filter(
      (e) => e.status === 'insufficient_data' || e.status === 'no_source_mastery',
    ).length;

    let insightSentence: string;
    if (observedCount === 0) {
      insightSentence = `No observed values for ${skill}; conditional co-mastery rates cannot be calculated.`;
    } else if (metCount === 0) {
      insightSentence = `0/${observedCount} students meet the ${masteryThreshold}% cutoff on ${skill}, so outgoing conditional probabilities are undefined (denominator is 0).`;
    } else if (strongestOutgoing) {
      const pct = ((strongestOutgoing.probability ?? 0) * 100).toFixed(1);
      const margB =
        strongestOutgoing.targetMarginalInJoint !== null
          ? ` vs ${(strongestOutgoing.targetMarginalInJoint * 100).toFixed(1)}% marginal for ${strongestOutgoing.toSkill}`
          : '';
      const zeroNote =
        zeroTransitionCount > 0
          ? ` ${zeroTransitionCount} target skill${zeroTransitionCount === 1 ? '' : 's'} had 0 co-mastering students.`
          : '';
      insightSentence = `Among students meeting ${skill}, ${pct}% (${strongestOutgoing.bothMet}/${strongestOutgoing.sourceMet}) also meet ${strongestOutgoing.toSkill}${margB}.${zeroNote}`;
    } else if (zeroTransitionCount > 0) {
      insightSentence = `Students meeting ${skill} showed 0 co-mastering transitions across ${zeroTransitionCount} skill pair${zeroTransitionCount === 1 ? '' : 's'} at ≥${masteryThreshold}% (n ≥ ${minSupport} denominator).`;
    } else {
      insightSentence = `Fewer than ${minSupport} students meet ${skill} in joint observations (${metCount}/${observedCount} overall), so conditional probabilities are suppressed to avoid misleading estimates.`;
    }

    return {
      skill,
      idx,
      observedCount,
      missingCount,
      metCount,
      marginalPct,
      strongestOutgoing,
      strongestIncoming,
      zeroTransitionCount,
      insufficientCount,
      insightSentence,
    };
  });

  return {
    threshold: masteryThreshold,
    minSupport,
    totalStudents,
    matrix,
    edges,
    perSkill,
  };
}

export interface StudentLowSkill {
  skill: SkillName;
  value: number;
}

export interface StudentSupportRow {
  username: string;
  school: string;
  std: string;
  overallSkillMean: number | null;
  totalPct: number | null;
  observedCount: number;
  metSkillsCount: number;
  lowSkills: StudentLowSkill[];
  missingSkills: SkillName[];
  belowOverallBenchmark: boolean;
  twoOrMoreLowSkills: boolean;
  flaggedReason: string;
}

export interface SkillSupportGroupSummary {
  skill: SkillName;
  idx: number;
  totalStudents: number;
  observedCount: number;
  missingCount: number;
  belowCount: number;
  metCount: number;
  belowPct: number | null;
  metPct: number | null;
}

export interface StudentSupportAnalysis {
  masteryThreshold: number;
  benchmark: number;
  masterySource: MasterySource;
  sourceLabel: string;
  totalStudents: number;
  studentsWithMissingSkills: number;
  allRows: StudentSupportRow[];
  roster: StudentSupportRow[];
  groupSummary: SkillSupportGroupSummary[];
}

export function computeStudentSupportAnalysis(
  students: string[][],
  roleCols: RoleColumns,
  skillMatrix: (number | null)[][],
  totalPcts: (number | null)[],
  masteryThreshold: number,
  benchmark: number,
  masterySource: MasterySource,
): StudentSupportAnalysis {
  const sourceLabel =
    masterySource === 'cdm'
      ? 'DINA posterior probability %'
      : 'Observed Bebras scoring %';

  const allRows: StudentSupportRow[] = students.map((row, i) => {
    const skillVals = skillMatrix[i] ?? [];
    const observedVals: number[] = [];
    const lowSkills: StudentLowSkill[] = [];
    const missingSkills: SkillName[] = [];
    let metSkillsCount = 0;

    SKILLS.forEach((skill, j) => {
      const v = skillVals[j];
      if (v === null || v === undefined || Number.isNaN(v)) {
        missingSkills.push(skill);
      } else {
        observedVals.push(v);
        if (v < masteryThreshold) {
          lowSkills.push({ skill, value: v });
        } else {
          metSkillsCount++;
        }
      }
    });

    lowSkills.sort((a, b) => a.value - b.value);

    const overallSkillMean = observedVals.length > 0 ? mean(observedVals) : null;
    const belowOverallBenchmark = overallSkillMean !== null && overallSkillMean < benchmark;
    const twoOrMoreLowSkills = lowSkills.length >= 2;

    let flaggedReason = 'Not flagged';
    if (belowOverallBenchmark && twoOrMoreLowSkills) {
      flaggedReason = `Mean < ${benchmark}% & ≥2 skills < ${masteryThreshold}%`;
    } else if (belowOverallBenchmark) {
      flaggedReason = `Mean < ${benchmark}% benchmark`;
    } else if (twoOrMoreLowSkills) {
      flaggedReason = `≥2 skills < ${masteryThreshold}%`;
    }

    return {
      username:
        roleCols.username >= 0
          ? String(row[roleCols.username] ?? '').trim() || '(blank)'
          : `Student ${i + 1}`,
      school: schoolLabel(row, roleCols.school),
      std: roleCols.standard >= 0 ? String(row[roleCols.standard] ?? '').trim() || '#NA' : '—',
      overallSkillMean,
      totalPct: totalPcts[i] ?? null,
      observedCount: observedVals.length,
      metSkillsCount,
      lowSkills,
      missingSkills,
      belowOverallBenchmark,
      twoOrMoreLowSkills,
      flaggedReason,
    };
  });

  const roster = allRows
    .filter((s) => s.overallSkillMean !== null && (s.belowOverallBenchmark || s.twoOrMoreLowSkills))
    .sort((a, b) => {
      const meanDiff = (a.overallSkillMean ?? 0) - (b.overallSkillMean ?? 0);
      if (Math.abs(meanDiff) > 1e-9) return meanDiff;
      return b.lowSkills.length - a.lowSkills.length;
    });

  const groupSummary: SkillSupportGroupSummary[] = SKILLS.map((skill, idx) => {
    let observedCount = 0;
    let missingCount = 0;
    let belowCount = 0;

    for (let i = 0; i < students.length; i++) {
      const v = skillMatrix[i]?.[idx];
      if (v === null || v === undefined || Number.isNaN(v)) {
        missingCount++;
      } else {
        observedCount++;
        if (v < masteryThreshold) belowCount++;
      }
    }

    const metCount = observedCount - belowCount;
    const belowPct = observedCount > 0 ? (belowCount / observedCount) * 100 : null;
    const metPct = observedCount > 0 ? (metCount / observedCount) * 100 : null;

    return {
      skill,
      idx,
      totalStudents: students.length,
      observedCount,
      missingCount,
      belowCount,
      metCount,
      belowPct,
      metPct,
    };
  });

  const studentsWithMissingSkills = allRows.filter((r) => r.missingSkills.length > 0).length;

  return {
    masteryThreshold,
    benchmark,
    masterySource,
    sourceLabel,
    totalStudents: students.length,
    studentsWithMissingSkills,
    allRows,
    roster,
    groupSummary,
  };
}
