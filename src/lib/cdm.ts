import {
  SKILLS,
  type CdmBinarizeRule,
  type FrameworkCandidate,
  type LogEntry,
  type MatchedQuestion,
} from './types';
import { normalizeText, smartFindColumn } from './parser';

export function cdmBuildBinaryMatrix(
  items: Array<{ colIndex: number }>,
  students: string[][],
  rule: CdmBinarizeRule,
): { X: (number | null)[][]; logs: LogEntry[] } {
  const J = items.length;
  const maxPerQ = new Array<number>(J).fill(-Infinity);
  students.forEach((row) => {
    items.forEach((q, j) => {
      const v = parseFloat(String(row[q.colIndex] ?? ''));
      if (!Number.isNaN(v) && v > maxPerQ[j]) maxPerQ[j] = v;
    });
  });

  const X: (number | null)[][] = [];
  let blankCount = 0;
  let zeroAsMissingCount = 0;

  students.forEach((row) => {
    const xi: (number | null)[] = [];
    items.forEach((q, j) => {
      const raw = row[q.colIndex];
      const str = raw === undefined || raw === null ? '' : String(raw).trim();
      const v = parseFloat(str);
      if (str === '' || Number.isNaN(v)) {
        xi.push(null);
        blankCount++;
        return;
      }
      if (rule === 'eqmax') {
        xi.push(v === maxPerQ[j] ? 1 : 0);
      } else if (rule === 'gt0') {
        xi.push(v > 0 ? 1 : 0);
      } else {
        if (v > 0) xi.push(1);
        else if (v === 0) {
          xi.push(null);
          zeroAsMissingCount++;
        } else {
          xi.push(0);
        }
      }
    });
    X.push(xi);
  });

  const logs: LogEntry[] = [];
  if (blankCount > 0) {
    logs.push({
      phase: 'cdm',
      level: 'warn',
      text: `${blankCount} response value(s) were blank/non-numeric — treated as missing.`,
    });
  }
  if (rule === 'auto' && zeroAsMissingCount > 0) {
    logs.push({
      phase: 'cdm',
      level: 'info',
      text: `${zeroAsMissingCount} zero-value response(s) were treated as not attempted (missing) under Auto.`,
    });
  }
  return { X, logs };
}

export function cdmAllPatterns(K: number): number[][] {
  const patterns: number[][] = [];
  for (let m = 0; m < 1 << K; m++) {
    const pat: number[] = [];
    for (let k = 0; k < K; k++) pat.push((m >> k) & 1);
    patterns.push(pat);
  }
  return patterns;
}

export function cdmIdealResponses(Q: number[][], patterns: number[][]): number[][] {
  const J = Q.length;
  const K = Q[0]?.length ?? 0;
  const A = patterns.length;
  const ideal: number[][] = new Array(A);
  for (let a = 0; a < A; a++) {
    ideal[a] = new Array(J);
    for (let j = 0; j < J; j++) {
      let has = 1;
      for (let k = 0; k < K; k++) {
        if (Q[j][k] === 1 && patterns[a][k] === 0) {
          has = 0;
          break;
        }
      }
      ideal[a][j] = has;
    }
  }
  return ideal;
}

export function cdmFitDINA(
  X: (number | null)[][],
  Q: number[][],
  opts: { maxIter?: number; tol?: number } = {},
) {
  const maxIter = opts.maxIter ?? 100;
  const tol = opts.tol ?? 1e-5;
  const N = X.length;
  const J = Q.length;
  const K = Q[0]?.length ?? 8;
  const patterns = cdmAllPatterns(K);
  const A = patterns.length;
  const ideal = cdmIdealResponses(Q, patterns);
  const s = new Array<number>(J).fill(0.2);
  const g = new Array<number>(J).fill(0.2);
  const popProb = new Array<number>(A).fill(1 / A);
  let prevLL = -Infinity;
  let iterUsed = 0;
  let posterior: number[][] = [];

  for (let iter = 0; iter < maxIter; iter++) {
    iterUsed = iter + 1;
    posterior = new Array(N);
    const popProbNew = new Array<number>(A).fill(0);
    const numS = new Array<number>(J).fill(0);
    const denomS = new Array<number>(J).fill(0);
    const numG = new Array<number>(J).fill(0);
    const denomG = new Array<number>(J).fill(0);
    let totalLL = 0;

    for (let i = 0; i < N; i++) {
      const lik = new Array<number>(A);
      for (let a = 0; a < A; a++) {
        let L = 1;
        for (let j = 0; j < J; j++) {
          const xij = X[i][j];
          if (xij === null) continue;
          const pCorrect = ideal[a][j] === 1 ? 1 - s[j] : g[j];
          L *= xij === 1 ? pCorrect : 1 - pCorrect;
        }
        lik[a] = L;
      }
      let denom = 0;
      for (let a = 0; a < A; a++) denom += lik[a] * popProb[a];
      totalLL += Math.log(denom > 0 ? denom : 1e-300);
      const post = new Array<number>(A);
      for (let a = 0; a < A; a++) post[a] = denom > 0 ? (lik[a] * popProb[a]) / denom : 1 / A;
      posterior[i] = post;
      for (let a = 0; a < A; a++) popProbNew[a] += post[a];
      for (let j = 0; j < J; j++) {
        const xij = X[i][j];
        if (xij === null) continue;
        for (let a = 0; a < A; a++) {
          if (ideal[a][j] === 1) {
            denomS[j] += post[a];
            numS[j] += post[a] * (1 - xij);
          } else {
            denomG[j] += post[a];
            numG[j] += post[a] * xij;
          }
        }
      }
    }

    for (let a = 0; a < A; a++) popProb[a] = N > 0 ? popProbNew[a] / N : 1 / A;
    for (let j = 0; j < J; j++) {
      s[j] = denomS[j] > 0 ? numS[j] / denomS[j] : s[j];
      g[j] = denomG[j] > 0 ? numG[j] / denomG[j] : g[j];
      s[j] = Math.min(Math.max(s[j], 0.001), 0.5);
      g[j] = Math.min(Math.max(g[j], 0.001), 0.5);
    }

    if (Math.abs(totalLL - prevLL) < tol) {
      prevLL = totalLL;
      break;
    }
    prevLL = totalLL;
  }

  return { s, g, popProb, posterior, patterns, ideal, loglik: prevLL, iterations: iterUsed };
}

export function cdmMarginalMastery(posterior: number[][], patterns: number[][], K = 8): number[][] {
  return posterior.map((post) => {
    const probs = new Array<number>(K).fill(0);
    for (let a = 0; a < patterns.length; a++) {
      for (let k = 0; k < K; k++) {
        if (patterns[a][k] === 1) probs[k] += post[a];
      }
    }
    return probs;
  });
}

export interface AgreementQuestion {
  displayName: string;
  colIndex: number;
  entries: Array<{ candidateIdx: number; candidateName: string; vector: number[] }>;
}

export interface DisputedCell {
  questionKey: string;
  skillIdx: number;
}

export interface CandidateMatchResult {
  name: string;
  matched: Array<{ name: string; colIndex: number; vector: number[] }>;
  unmatched: string[];
}

export function cdmBuildAgreementGrid(
  candidates: Array<Pick<FrameworkCandidate, 'questionNames' | 'vectors'> & { name: string }>,
  rawHeader: string[],
): {
  questions: AgreementQuestion[];
  perCandidate: CandidateMatchResult[];
  unanimousCount: number;
  disputedCount: number;
  disputedCells: DisputedCell[];
} {
  const perCandidate: CandidateMatchResult[] = candidates.map((c) => {
    const matched: Array<{ name: string; colIndex: number; vector: number[] }> = [];
    const unmatched: string[] = [];
    c.questionNames.forEach((qn, idx) => {
      const m = smartFindColumn(rawHeader, qn, null);
      if (m.col >= 0) matched.push({ name: qn, colIndex: m.col, vector: c.vectors[idx] });
      else unmatched.push(qn);
    });
    return { name: c.name, matched, unmatched };
  });

  const questionMap: Record<string, AgreementQuestion> = {};
  perCandidate.forEach((result, cIdx) => {
    result.matched.forEach((q) => {
      const key = normalizeText(q.name);
      if (!questionMap[key]) {
        questionMap[key] = { displayName: q.name, colIndex: q.colIndex, entries: [] };
      }
      questionMap[key].entries.push({
        candidateIdx: cIdx,
        candidateName: candidates[cIdx].name,
        vector: q.vector,
      });
    });
  });

  const questions = Object.values(questionMap);
  let unanimousCount = 0;
  let disputedCount = 0;
  const disputedCells: DisputedCell[] = [];

  questions.forEach((q) => {
    SKILLS.forEach((_, k) => {
      const vals = q.entries.map((e) => e.vector[k]);
      const allSame = vals.every((v) => v === vals[0]);
      if (allSame) unanimousCount++;
      else {
        disputedCount++;
        disputedCells.push({ questionKey: q.displayName, skillIdx: k });
      }
    });
  });

  return { questions, perCandidate, unanimousCount, disputedCount, disputedCells };
}

export interface ResidualResolutionRow {
  question: string;
  skill: string;
  residual0: number;
  residual1: number;
  recommend: 0 | 1 | null;
}

export function cdmResolveDisputedByResponseData(
  questions: AgreementQuestion[],
  disputedCells: DisputedCell[],
  students: string[][],
  rule: 'auto' | 'gt0' | 'eqmax' = 'auto',
) {
  const items = questions.map((q) => ({
    name: q.displayName,
    colIndex: q.colIndex,
    vector: SKILLS.map((_, k) => {
      const vals = q.entries.map((e) => e.vector[k]);
      const ones = vals.filter((v) => v === 1).length;
      return ones > vals.length / 2 ? 1 : 0;
    }),
  }));
  const Q = items.map((it) => it.vector);
  const { X } = cdmBuildBinaryMatrix(items, students, rule);
  const patterns = cdmAllPatterns(8);
  const idealBase = cdmIdealResponses(Q, patterns);

  const N = X.length;
  const A = patterns.length;
  const J = items.length;
  const dist: number[][] = new Array(N);
  for (let i = 0; i < N; i++) {
    dist[i] = new Array(A).fill(0);
    for (let a = 0; a < A; a++) {
      let d = 0;
      for (let j = 0; j < J; j++) {
        if (X[i][j] === null) continue;
        if (X[i][j] !== idealBase[a][j]) d++;
      }
      dist[i][a] = d;
    }
  }
  let baselineResidual = 0;
  for (let i = 0; i < N; i++) baselineResidual += Math.min(...dist[i]);

  const qIndexByKey: Record<string, number> = {};
  questions.forEach((q, idx) => {
    qIndexByKey[q.displayName] = idx;
  });

  const resolvedRows: ResidualResolutionRow[] = disputedCells.map((cell) => {
    const jStar = qIndexByKey[cell.questionKey];
    const kStar = cell.skillIdx;
    const results: Record<0 | 1, number> = { 0: 0, 1: 0 };
    ([0, 1] as const).forEach((val) => {
      const modVector = items[jStar].vector.slice();
      modVector[kStar] = val;
      const idealJ = patterns.map((pat) => {
        let has = 1;
        for (let k = 0; k < 8; k++) {
          if (modVector[k] === 1 && pat[k] === 0) {
            has = 0;
            break;
          }
        }
        return has;
      });
      let sum = 0;
      for (let i = 0; i < N; i++) {
        let minD = Infinity;
        for (let a = 0; a < A; a++) {
          let d = dist[i][a];
          if (X[i][jStar] !== null) {
            const oldMatch = X[i][jStar] === idealBase[a][jStar] ? 0 : 1;
            const newMatch = X[i][jStar] === idealJ[a] ? 0 : 1;
            d = d - oldMatch + newMatch;
          }
          if (d < minD) minD = d;
        }
        sum += minD;
      }
      results[val] = sum;
    });
    const recommend: 0 | 1 | null = results[1] < results[0] ? 1 : results[0] < results[1] ? 0 : null;
    return {
      question: cell.questionKey,
      skill: SKILLS[kStar],
      residual0: results[0],
      residual1: results[1],
      recommend,
    };
  });

  const finalVectors = items.map((it) => it.vector.slice());
  resolvedRows.forEach((r) => {
    if (r.recommend === null) return;
    const jIdx = qIndexByKey[r.question];
    const kIdx = SKILLS.indexOf(r.skill as (typeof SKILLS)[number]);
    if (jIdx >= 0 && kIdx >= 0) finalVectors[jIdx][kIdx] = r.recommend;
  });

  return {
    baselineResidual,
    studentCount: N,
    resolvedRows,
    questionNames: items.map((it) => it.name),
    finalVectors,
  };
}

export interface VoteResolutionRow {
  question: string;
  skill: string;
  ones: number;
  zeros: number;
  total: number;
  isTie: boolean;
  majorityValue: 0 | 1 | null;
  tieResolution?: ResidualResolutionRow;
}

export function cdmResolveByMajorityVote(
  questions: AgreementQuestion[],
  disputedCells: DisputedCell[],
  students: string[][],
  rule: 'auto' | 'gt0' | 'eqmax' = 'auto',
) {
  const qIndexByKey: Record<string, number> = {};
  questions.forEach((q, idx) => {
    qIndexByKey[q.displayName] = idx;
  });

  const voteRows: VoteResolutionRow[] = disputedCells.map((cell) => {
    const q = questions[qIndexByKey[cell.questionKey]];
    const vals = q.entries.map((e) => e.vector[cell.skillIdx]);
    const ones = vals.filter((v) => v === 1).length;
    const zeros = vals.length - ones;
    const isTie = ones === zeros;
    return {
      question: cell.questionKey,
      skill: SKILLS[cell.skillIdx],
      ones,
      zeros,
      total: vals.length,
      isTie,
      majorityValue: isTie ? null : ones > zeros ? 1 : 0,
    };
  });

  const tiedCells = disputedCells.filter((_, idx) => voteRows[idx].isTie);
  const items = questions.map((q) => ({
    name: q.displayName,
    colIndex: q.colIndex,
    vector: SKILLS.map((_, k) => {
      const vals = q.entries.map((e) => e.vector[k]);
      const ones = vals.filter((v) => v === 1).length;
      return ones > vals.length / 2 ? 1 : 0;
    }),
  }));

  const finalVectors = items.map((it) => it.vector.slice());
  voteRows.forEach((r) => {
    if (!r.isTie && r.majorityValue !== null) {
      const jIdx = qIndexByKey[r.question];
      const kIdx = SKILLS.indexOf(r.skill as (typeof SKILLS)[number]);
      if (jIdx >= 0 && kIdx >= 0) finalVectors[jIdx][kIdx] = r.majorityValue;
    }
  });

  let tieResolutionN: number | null = null;
  if (tiedCells.length > 0 && students.length > 0) {
    const tieRes = cdmResolveDisputedByResponseData(questions, tiedCells, students, rule);
    tieResolutionN = tieRes.studentCount;
    let ti = 0;
    voteRows.forEach((r) => {
      if (r.isTie) {
        const res = tieRes.resolvedRows[ti++];
        r.tieResolution = res;
        if (res && res.recommend !== null) {
          const jIdx = qIndexByKey[r.question];
          const kIdx = SKILLS.indexOf(r.skill as (typeof SKILLS)[number]);
          if (jIdx >= 0 && kIdx >= 0) finalVectors[jIdx][kIdx] = res.recommend;
        }
      }
    });
  }

  return {
    voteRows,
    decidedCount: voteRows.filter((r) => !r.isTie).length,
    tiedCount: tiedCells.length,
    tieResolutionN,
    questionNames: items.map((it) => it.name),
    finalVectors,
  };
}

export function serializeFilterState(filterState: Record<number, Set<string>>): string {
  return JSON.stringify(
    Object.keys(filterState)
      .map(Number)
      .sort((a, b) => a - b)
      .map((col) => [col, [...(filterState[col] ?? [])].sort()]),
  );
}

export function getActiveSkillMatrix(
  students: string[][],
  scoringMatrix: (number | null)[][],
  masterySource: 'scoring' | 'cdm',
  cdmResult: { marginals: number[][]; studentsUsed: string[][] } | null,
): (number | null)[][] {
  if (masterySource === 'cdm' && cdmResult && cdmResult.marginals && cdmResult.studentsUsed) {
    const rowToMarginal = new Map<string[], number[]>();
    cdmResult.studentsUsed.forEach((r, i) => rowToMarginal.set(r, cdmResult.marginals[i]));
    return students.map((row) => {
      const m = rowToMarginal.get(row);
      return m ? m.map((p) => Math.round(p * 10000) / 100) : new Array<number | null>(8).fill(null);
    });
  }
  return scoringMatrix;
}

export function cdmBuildStudentExportRows(
  items: MatchedQuestion[],
  students: string[][],
  marginals: number[][],
  usernameCol: number,
  thresholdPct: number,
): string[][] {
  const threshold = thresholdPct / 100;
  const header = [
    'Username',
    ...SKILLS.map((s) => `${s} - Mastery %`),
    ...SKILLS.map((s) => `${s} (M/N)`),
  ];
  const rows = students.map((row, i) => {
    const uname = usernameCol >= 0 ? String(row[usernameCol] ?? '(blank)') : `Row ${i + 1}`;
    const probs = marginals[i] ?? new Array(8).fill(0);
    return [
      uname,
      ...probs.map((p) => (p * 100).toFixed(1)),
      ...probs.map((p) => (p >= threshold ? 'M' : 'N')),
    ];
  });
  void items;
  return [header, ...rows];
}
