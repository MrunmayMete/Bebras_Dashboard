import {
  BEBRAS_TIER_POINTS,
  ROLE_DEFS,
  SKILLS,
  TIER_ORDER,
  USERNAME_PLACEHOLDERS,
  type DuplicateGroup,
  type FrameworkData,
  type LogEntry,
  type MatchedQuestion,
  type MultiFileSummaryEntry,
  type NumericColRange,
  type PlaceholderUsernameRow,
  type RoleColumns,
  type RoleKey,
  type StudentTierPercents,
  type TierExtremes,
  type TierName,
} from './types';
import { mean } from './stats';

export function normalizeText(s: unknown): string {
  return (s ?? '')
    .toString()
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SmartMatchResult {
  col: number;
  type: 'exact' | 'word-boundary' | 'substring' | 'ambiguous' | 'none';
  candidates?: number[];
}

export function smartFindColumn(
  header: string[],
  target: string,
  allowedIndices?: number[] | null,
): SmartMatchResult {
  const t = normalizeText(target);
  if (!t) return { col: -1, type: 'none' };
  const pool = allowedIndices && allowedIndices.length > 0 ? allowedIndices : header.map((_, i) => i);

  for (const i of pool) {
    if (normalizeText(header[i]) === t) return { col: i, type: 'exact' };
  }

  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let wb: RegExp | null = null;
  try {
    wb = new RegExp(`\\b${esc}\\b`, 'i');
  } catch {
    wb = null;
  }
  if (wb) {
    const wbMatches: number[] = [];
    for (const i of pool) {
      if (wb.test(normalizeText(header[i]))) wbMatches.push(i);
    }
    if (wbMatches.length === 1) return { col: wbMatches[0], type: 'word-boundary' };
    if (wbMatches.length > 1) return { col: wbMatches[0], type: 'ambiguous', candidates: wbMatches };
  }

  const subMatches: number[] = [];
  for (const i of pool) {
    if (normalizeText(header[i]).includes(t)) subMatches.push(i);
  }
  if (subMatches.length === 1) return { col: subMatches[0], type: 'substring' };
  if (subMatches.length > 1) return { col: subMatches[0], type: 'ambiguous', candidates: subMatches };
  return { col: -1, type: 'none' };
}

export function detectRoleFromName(name: string): 'raw' | 'framework' | null {
  const n = (name || '').toLowerCase();
  if (n.includes('framework')) return 'framework';
  if (
    n.includes('raw data') ||
    n.includes('raw_data') ||
    n.includes('rawdata') ||
    n.includes('raw-data')
  ) {
    return 'raw';
  }
  return null;
}

export function detectProgramType(label: string): 'Propagate' | 'Prototype' | null {
  const n = (label || '').toLowerCase();
  if (n.includes('propagate')) return 'Propagate';
  if (n.includes('prototype')) return 'Prototype';
  return null;
}

export function detectFileKeywords(label: string): string[] {
  const n = (label || '').toLowerCase();
  const tags: string[] = [];
  if (n.includes('propagate')) tags.push('Propagate');
  else if (n.includes('prototype')) tags.push('Prototype');
  if (n.includes('brahmagupta') || n.includes('bramhagupta')) tags.push('Brahmagupta');
  else if (n.includes('bhaskara')) tags.push('Bhaskara');
  if (/(^|[^a-z])english([^a-z]|$)/.test(n)) tags.push('English');
  else if (/(^|[^a-z])hindi([^a-z]|$)/.test(n)) tags.push('Hindi');
  else if (/(^|[^a-z])marathi([^a-z]|$)/.test(n)) tags.push('Marathi');
  return tags;
}

export function buildTtestLabel(label: string, otherLabel: string): string {
  const combined = detectFileKeywords(label).join(' — ');
  const otherCombined = detectFileKeywords(otherLabel).join(' — ');
  if (combined && combined !== otherCombined) return combined;
  return label;
}

export function isPlaceholderUsername(v: string): boolean {
  return USERNAME_PLACEHOLDERS.has(v.toLowerCase().trim());
}

export function isNAColumn(rawRows: string[][] | null, colIndex: number): boolean {
  if (!rawRows || colIndex < 0) return true;
  const seen = new Set<string>();
  for (let i = 1; i < rawRows.length; i++) {
    const v = (rawRows[i][colIndex] ?? '').toString().trim();
    if (v !== '') seen.add(v);
  }
  if (seen.size === 0) return true;
  if (seen.size === 1 && [...seen][0] === '#N/A') return true;
  return false;
}

export function schoolLabel(row: string[], schoolCol: number): string {
  if (schoolCol < 0) return '#NA';
  return (row[schoolCol] ?? '').toString().trim() || '#NA';
}

export function detectRoleColumns(
  rawHeader: string[],
  colOverrides: Partial<Record<RoleKey, number>>,
): { roleCols: RoleColumns; logs: LogEntry[] } {
  const logs: LogEntry[] = [];
  const roleCols = {} as RoleColumns;

  ROLE_DEFS.forEach((role) => {
    if (Object.prototype.hasOwnProperty.call(colOverrides, role.key)) {
      const col = colOverrides[role.key] ?? -1;
      roleCols[role.key] = col;
      logs.push({
        phase: 'raw',
        level: 'ok',
        text: `"${role.label}" — using manual override: column ${col}${
          col >= 0 ? ` ("${rawHeader[col]}")` : ' (marked as not present)'
        }.`,
      });
      return;
    }
    if (role.fixed !== undefined) {
      roleCols[role.key] = role.fixed;
      logs.push({
        phase: 'raw',
        level: 'info',
        text: `"${role.label}" is assumed to be column ${role.fixed} ("${rawHeader[role.fixed] ?? ''}").`,
      });
      return;
    }
    const terms = role.substrList || (role.substr ? [role.substr] : []);
    for (const term of terms) {
      const m = smartFindColumn(rawHeader, term);
      if (m.col >= 0) {
        roleCols[role.key] = m.col;
        if (m.type === 'ambiguous' && m.candidates) {
          const cands = m.candidates.map((c) => `"${rawHeader[c]}" (col ${c})`).join(', ');
          logs.push({
            phase: 'raw',
            level: 'warn',
            text: `"${role.label}" — AMBIGUOUS on "${term}": ${m.candidates.length} columns matched [${cands}]. Auto-picked column ${m.col} — check the column mapping panel if wrong.`,
          });
        } else {
          logs.push({
            phase: 'raw',
            level: 'ok',
            text: `"${role.label}" — matched column ${m.col} ("${rawHeader[m.col]}") via ${m.type} match on "${term}".`,
          });
        }
        return;
      }
    }
    roleCols[role.key] = -1;
    logs.push({
      phase: 'raw',
      level: 'warn',
      text: `"${role.label}" — searched header text for [${terms.join(', ')}] and found no matching column.`,
    });
  });

  return { roleCols, logs };
}

export function dedupeRows(
  rawRows: string[][],
  usernameCol: number,
): {
  studentsDeduped: string[][];
  duplicatesRemoved: number;
  blankUsernameRows: number;
  placeholderUsernameRows: PlaceholderUsernameRow[];
  duplicateGroupDetails: DuplicateGroup[];
  dedupedUsernames: string[];
} {
  const groups: Record<string, string[][]> = {};
  const map = new Map<string, string[]>();
  let blankUsernameRows = 0;
  const placeholderUsernameRows: PlaceholderUsernameRow[] = [];
  let blankCounter = 0;

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    const uname = usernameCol >= 0 ? (row[usernameCol] ?? '').toString().trim() : '';
    if (uname === '') {
      blankUsernameRows++;
      map.set(`__blank_username_row_${blankCounter++}__`, row);
      continue;
    }
    if (isPlaceholderUsername(uname)) {
      placeholderUsernameRows.push({ value: uname, row });
      map.set(`__placeholder_username_row_${blankCounter++}__`, row);
      continue;
    }
    if (!groups[uname]) groups[uname] = [];
    groups[uname].push(row);
  }

  const duplicateGroupDetails: DuplicateGroup[] = [];
  let duplicatesRemoved = 0;
  Object.entries(groups).forEach(([uname, rows]) => {
    const kept = rows[rows.length - 1];
    map.set(uname, kept);
    if (rows.length > 1) {
      duplicatesRemoved += rows.length - 1;
      duplicateGroupDetails.push({ username: uname, rows, keptRow: kept });
    }
  });

  return {
    studentsDeduped: [...map.values()],
    duplicatesRemoved,
    blankUsernameRows,
    placeholderUsernameRows,
    duplicateGroupDetails,
    dedupedUsernames: duplicateGroupDetails.map((g) => `${g.username} (×${g.rows.length})`),
  };
}

export function computeNumericColumnRange(
  rawHeader: string[],
  studentsDeduped: string[][],
): { range: NumericColRange; logs: LogEntry[] } {
  const logs: LogEntry[] = [];
  const startAnchor = smartFindColumn(rawHeader, 'team leader standard');
  const endAnchor = smartFindColumn(rawHeader, 'team rank');

  let start = 0;
  let end = rawHeader.length;

  if (startAnchor.col >= 0) {
    start = startAnchor.col + 1;
    logs.push({
      phase: 'raw',
      level: 'ok',
      text: `Numeric-column anchor "Team Leader Standard" found at column ${startAnchor.col} ("${rawHeader[startAnchor.col]}") — question columns start at column ${start}.`,
    });
  } else {
    logs.push({
      phase: 'raw',
      level: 'warn',
      text: 'Numeric-column anchor "Team Leader Standard" not found — scanning from column 0.',
    });
  }

  if (endAnchor.col >= 0) {
    end = endAnchor.col;
    logs.push({
      phase: 'raw',
      level: 'ok',
      text: `Numeric-column anchor "Team Rank" found at column ${endAnchor.col} ("${rawHeader[endAnchor.col]}") — question columns end before column ${end}.`,
    });
  } else {
    logs.push({
      phase: 'raw',
      level: 'warn',
      text: 'Numeric-column anchor "Team Rank" not found — scanning through the last column.',
    });
  }

  if (end <= start) {
    logs.push({
      phase: 'raw',
      level: 'err',
      text: `Numeric-column range inverted (start ${start}, end ${end}) — falling back to full header.`,
    });
    start = 0;
    end = rawHeader.length;
  }

  const allIndices: number[] = [];
  for (let i = start; i < end; i++) allIndices.push(i);

  const blankCols: number[] = [];
  const indices = allIndices.filter((i) => {
    const allBlank = studentsDeduped.every((r) => {
      const v = r[i];
      return v === undefined || v === null || v.toString().trim() === '';
    });
    if (allBlank) {
      blankCols.push(i);
      return false;
    }
    return true;
  });

  if (blankCols.length > 0) {
    const names = blankCols.map((i) => `"${rawHeader[i]}" (col ${i})`).join(', ');
    logs.push({
      phase: 'raw',
      level: 'warn',
      text: `${blankCols.length} blank column(s) inside numeric range excluded from question matching: ${names}.`,
    });
  }

  logs.push({
    phase: 'raw',
    level: 'ok',
    text: `Final numeric/question-column search space: ${indices.length} column(s).`,
  });

  return { range: { start, end, indices }, logs };
}

export function parseFrameworkRows(rows: string[][]): {
  names: string[];
  vectors: number[][];
  dupCount: number;
  skipped: number;
  dataRowCount: number;
} {
  const cleanRows = rows.filter((r) => r.length > 1 && r.some((c) => (c ?? '').toString().trim() !== ''));
  const dataRows = cleanRows.slice(1);
  let names: string[] = [];
  let vectors: number[][] = [];
  let skipped = 0;

  dataRows.forEach((r) => {
    if (r.length < 9) {
      skipped++;
      return;
    }
    names.push((r[0] ?? '').toString().trim());
    const vec = r.slice(r.length - 8).map((x) => (parseInt(String(x), 10) === 1 ? 1 : 0));
    vectors.push(vec);
  });

  const lastIndexByName: Record<string, number> = {};
  names.forEach((n, i) => {
    lastIndexByName[n] = i;
  });
  const keepIdx = Object.values(lastIndexByName).sort((a, b) => a - b);
  const dupCount = names.length - keepIdx.length;
  names = keepIdx.map((i) => names[i]);
  vectors = keepIdx.map((i) => vectors[i]);

  return { names, vectors, dupCount, skipped, dataRowCount: dataRows.length };
}

export function matchFrameworkQuestions(
  framework: FrameworkData | null,
  rawHeader: string[] | null,
  numericColRange: NumericColRange,
  questionOverrides: Record<number, number>,
): { identifiedQuestions: MatchedQuestion[]; allMatched: MatchedQuestion[]; logs: LogEntry[] } {
  const logs: LogEntry[] = [];
  if (!framework || !rawHeader) {
    logs.push({
      phase: 'match',
      level: 'info',
      text: `Skipped — waiting on both files (raw data ${rawHeader ? 'loaded' : 'not loaded'}, framework ${framework ? 'loaded' : 'not loaded'}).`,
    });
    return { identifiedQuestions: [], allMatched: [], logs };
  }

  const commonNames: MatchedQuestion[] = [];
  const unmatched: string[] = [];

  framework.questionNames.forEach((qn, idx) => {
    if (Object.prototype.hasOwnProperty.call(questionOverrides, idx)) {
      const ov = questionOverrides[idx];
      if (ov >= 0) {
        commonNames.push({
          name: qn,
          colIndex: ov,
          vector: framework.vectors[idx],
          fwIdx: idx,
          globalOrder: commonNames.length,
          tier: null,
        });
        logs.push({
          phase: 'match',
          level: 'ok',
          text: `Framework question "${qn}" → manually mapped to column ${ov} ("${rawHeader[ov]}").`,
        });
      } else {
        unmatched.push(qn);
        logs.push({
          phase: 'match',
          level: 'warn',
          text: `Framework question "${qn}" → manually marked as not matched.`,
        });
      }
      return;
    }

    const searchPool = numericColRange.indices.length > 0 ? numericColRange.indices : undefined;
    const m = smartFindColumn(rawHeader, qn, searchPool);
    if (m.type === 'ambiguous' && m.candidates) {
      commonNames.push({
        name: qn,
        colIndex: m.col,
        vector: framework.vectors[idx],
        fwIdx: idx,
        globalOrder: commonNames.length,
        tier: null,
      });
      const cands = m.candidates.map((c) => `"${rawHeader[c]}" (col ${c})`).join(', ');
      logs.push({
        phase: 'match',
        level: 'warn',
        text: `Framework question "${qn}" → AMBIGUOUS: matched ${m.candidates.length} columns [${cands}]. Auto-picked column ${m.col}.`,
      });
    } else if (m.col >= 0) {
      commonNames.push({
        name: qn,
        colIndex: m.col,
        vector: framework.vectors[idx],
        fwIdx: idx,
        globalOrder: commonNames.length,
        tier: null,
      });
      logs.push({
        phase: 'match',
        level: 'ok',
        text: `Framework question "${qn}" → matched column ${m.col} ("${rawHeader[m.col]}") via ${m.type} match.`,
      });
    } else {
      unmatched.push(qn);
      logs.push({
        phase: 'match',
        level: 'err',
        text: `Framework question "${qn}" → no matching column found in raw data header.`,
      });
    }
  });

  logs.push({
    phase: 'match',
    level: unmatched.length > 0 ? 'warn' : 'ok',
    text: `Matched ${commonNames.length} of ${framework.questionNames.length} framework questions (${unmatched.length} unmatched).`,
  });

  const n = commonNames.length;
  const perCat = Math.floor(n / 3);
  const remainder = n - perCat * 3;
  commonNames.forEach((q, i) => {
    q.globalOrder = i;
    if (i < perCat) q.tier = 'Easy';
    else if (i < 2 * perCat) q.tier = 'Medium';
    else if (i < 3 * perCat) q.tier = 'Hard';
    else q.tier = null;
  });

  const identifiedQuestions = commonNames.filter((q) => q.tier !== null);
  logs.push({
    phase: 'match',
    level: 'ok',
    text: `Tiering: ${n} matched questions split into thirds → Easy: 1–${perCat}, Medium: ${perCat + 1}–${2 * perCat}, Hard: ${2 * perCat + 1}–${3 * perCat} (${perCat} per tier).`,
  });
  if (remainder > 0) {
    const leftoverNames = commonNames
      .slice(3 * perCat)
      .map((q) => `"${q.name}"`)
      .join(', ');
    logs.push({
      phase: 'match',
      level: 'err',
      text: `${remainder} matched question(s) left over after even thirds (${leftoverNames}) — excluded from tier scoring.`,
    });
  }

  return { identifiedQuestions, allMatched: commonNames, logs };
}

export function computeExtremesForTier(identifiedQuestions: MatchedQuestion[], tier: TierName) {
  const qs = identifiedQuestions.filter((q) => q.tier === tier);
  const min = new Array<number>(8).fill(0);
  const max = new Array<number>(8).fill(0);
  const pts = BEBRAS_TIER_POINTS[tier];
  const qMin = Math.min(pts.wrong, 0);
  const qMax = pts.correct;
  qs.forEach((q) => {
    for (let j = 0; j < 8; j++) {
      if (q.vector[j] === 1) {
        max[j] += qMax;
        min[j] += qMin;
      }
    }
  });
  return { min, max };
}

export function computeAllExtremes(identifiedQuestions: MatchedQuestion[]): TierExtremes {
  return {
    Easy: computeExtremesForTier(identifiedQuestions, 'Easy'),
    Medium: computeExtremesForTier(identifiedQuestions, 'Medium'),
    Hard: computeExtremesForTier(identifiedQuestions, 'Hard'),
  };
}

export function normalizeScore(val: number, min: number, max: number): number | null {
  if (max - min === 0) return null;
  return Math.max(0, Math.min(100, Math.round(((val - min) / (max - min)) * 10000) / 100));
}

export function computeStudentSkillScores(row: string[], identifiedQuestions: MatchedQuestion[]) {
  const out: Record<TierName, number[]> = {
    Easy: new Array(8).fill(0),
    Medium: new Array(8).fill(0),
    Hard: new Array(8).fill(0),
  };
  identifiedQuestions.forEach((q) => {
    if (!q.tier) return;
    let resp = parseInt(String(row[q.colIndex] ?? ''), 10);
    if (Number.isNaN(resp)) resp = 0;
    for (let j = 0; j < 8; j++) {
      out[q.tier][j] += q.vector[j] * resp;
    }
  });
  return out;
}

export function studentOverallSkillPercents(
  row: string[],
  identifiedQuestions: MatchedQuestion[],
  extremes: TierExtremes,
): (number | null)[] {
  const raw = computeStudentSkillScores(row, identifiedQuestions);
  return new Array(8).fill(null).map((_, j) => {
    let rawSum = 0;
    let minSum = 0;
    let maxSum = 0;
    let any = false;
    TIER_ORDER.forEach((tier) => {
      const hasTierQ = identifiedQuestions.some((q) => q.tier === tier && q.vector[j] === 1);
      if (!hasTierQ) return;
      rawSum += raw[tier][j];
      minSum += extremes[tier].min[j];
      maxSum += extremes[tier].max[j];
      any = true;
    });
    return any ? normalizeScore(rawSum, minSum, maxSum) : null;
  });
}

export function studentTierSkillPercents(
  row: string[],
  identifiedQuestions: MatchedQuestion[],
  extremes: TierExtremes,
): StudentTierPercents {
  const raw = computeStudentSkillScores(row, identifiedQuestions);
  const out: StudentTierPercents = {
    Easy: new Array(8).fill(null),
    Medium: new Array(8).fill(null),
    Hard: new Array(8).fill(null),
  };
  TIER_ORDER.forEach((tier) => {
    if (!identifiedQuestions.some((q) => q.tier === tier)) return;
    for (let j = 0; j < 8; j++) {
      out[tier][j] = normalizeScore(raw[tier][j], extremes[tier].min[j], extremes[tier].max[j]);
    }
  });
  return out;
}

export function computeStudentTotalPercent(
  row: string[],
  identifiedQuestions: MatchedQuestion[],
): number | null {
  if (identifiedQuestions.length === 0) return null;
  let rawSum = 0;
  let minSum = 0;
  let maxSum = 0;
  identifiedQuestions.forEach((q) => {
    if (!q.tier) return;
    let resp = parseInt(String(row[q.colIndex] ?? ''), 10);
    if (Number.isNaN(resp)) resp = 0;
    rawSum += resp;
    const pts = BEBRAS_TIER_POINTS[q.tier];
    minSum += Math.min(pts.wrong, 0);
    maxSum += pts.correct;
  });
  return normalizeScore(rawSum, minSum, maxSum);
}

export function computeSkillMatrixForDataset(
  header: string[],
  rows: string[][],
  fw: FrameworkData | null,
): { skillMatrix: (number | null)[][]; matchedCount: number; totalPercent: (number | null)[] } {
  if (!fw) {
    return {
      skillMatrix: rows.map(() => new Array<number | null>(8).fill(null)),
      matchedCount: 0,
      totalPercent: rows.map(() => null),
    };
  }
  const commonNames: MatchedQuestion[] = [];
  fw.questionNames.forEach((qn, idx) => {
    const m = smartFindColumn(header, qn, null);
    if (m.col >= 0) {
      commonNames.push({
        name: qn,
        colIndex: m.col,
        vector: fw.vectors[idx],
        fwIdx: idx,
        globalOrder: commonNames.length,
        tier: null,
      });
    }
  });
  const n = commonNames.length;
  const perCat = Math.floor(n / 3);
  commonNames.forEach((q, i) => {
    if (i < perCat) q.tier = 'Easy';
    else if (i < 2 * perCat) q.tier = 'Medium';
    else if (i < 3 * perCat) q.tier = 'Hard';
    else q.tier = null;
  });
  const identified = commonNames.filter((q) => q.tier !== null);
  const extremes = computeAllExtremes(identified);
  const skillMatrix = rows.map((row) => studentOverallSkillPercents(row, identified, extremes));
  const totalPercent = rows.map((row) => computeStudentTotalPercent(row, identified));
  return { skillMatrix, matchedCount: identified.length, totalPercent };
}

export function detectUnclaimedColumns(
  rawHeader: string[],
  studentsDeduped: string[][],
  roleCols: RoleColumns,
  allMatched: MatchedQuestion[],
) {
  const claimed = new Set<number>();
  Object.values(roleCols).forEach((c) => {
    if (c >= 0) claimed.add(c);
  });
  allMatched.forEach((q) => claimed.add(q.colIndex));

  const autoFilters: Array<{ col: number; label: string }> = [];
  const numericSkipped: Array<{ col: number; label: string }> = [];
  const tooManyValues: Array<{ col: number; label: string; uniqueCount: number }> = [];

  rawHeader.forEach((h, i) => {
    if (claimed.has(i)) return;
    const label = (h ?? '').toString().trim();
    if (!label) return;
    const vals = studentsDeduped.map((r) => (r[i] ?? '').toString().trim()).filter((v) => v !== '');
    if (vals.length > 0) {
      const numericCount = vals.filter((v) => !Number.isNaN(parseFloat(v)) && Number.isFinite(Number(v))).length;
      if (numericCount / vals.length >= 0.7) {
        numericSkipped.push({ col: i, label });
        return;
      }
    }
    const uniqueCount = new Set(vals).size;
    if (uniqueCount > 50) {
      tooManyValues.push({ col: i, label, uniqueCount });
      return;
    }
    if (uniqueCount > 0) {
      autoFilters.push({ col: i, label });
    }
  });

  return { autoFilters, numericSkipped, tooManyValues };
}

export function processSummaryFile(
  parsedRows: string[][],
  filename: string,
  framework: FrameworkData | null,
  benchmark: number,
): MultiFileSummaryEntry | null {
  if (!parsedRows || parsedRows.length < 2) return null;
  const rawHeaderOriginal = parsedRows[0].map((h) => String(h ?? ''));
  const header = rawHeaderOriginal.map((h) => h.trim().toLowerCase());
  const findCol = (substrs: string[]) => header.findIndex((h) => substrs.some((s) => h.includes(s)));
  const schoolIdx = findCol(['school name']);
  const userIdx = findCol(['team leader username', 'username']);
  const districtIdx = findCol(['district']);
  const dataRows = parsedRows.slice(1).filter((r) => r.some((c) => String(c ?? '').trim() !== ''));

  const schools = new Set<string>();
  const usernames = new Set<string>();
  dataRows.forEach((row) => {
    if (schoolIdx >= 0 && row[schoolIdx]) schools.add(String(row[schoolIdx]).trim());
    if (userIdx >= 0 && row[userIdx]) usernames.add(String(row[userIdx]).trim());
  });

  let districts: MultiFileSummaryEntry['districts'] = [];
  if (districtIdx >= 0 && framework) {
    const { skillMatrix } = computeSkillMatrixForDataset(rawHeaderOriginal, dataRows, framework);
    const byDistrict: Record<string, number[]> = {};
    dataRows.forEach((row, i) => {
      const d = row[districtIdx] ? String(row[districtIdx]).trim() : '';
      if (!d) return;
      if (!byDistrict[d]) byDistrict[d] = [];
      byDistrict[d].push(i);
    });
    districts = Object.entries(byDistrict).map(([name, rowIdx]) => {
      const skillMeans = SKILLS.map((_, j) => {
        const vals = rowIdx.map((i) => skillMatrix[i][j]).filter((v): v is number => v !== null);
        return vals.length ? mean(vals) : null;
      });
      const skillBelowPct = SKILLS.map((_, j) => {
        const vals = rowIdx.map((i) => skillMatrix[i][j]).filter((v): v is number => v !== null);
        if (vals.length === 0) return null;
        return (vals.filter((v) => v < benchmark).length / vals.length) * 100;
      });
      let strongIdx = -1;
      let weakIdx = -1;
      skillMeans.forEach((v, j) => {
        if (v !== null) {
          if (strongIdx === -1 || v > (skillMeans[strongIdx] ?? -Infinity)) strongIdx = j;
          if (weakIdx === -1 || v < (skillMeans[weakIdx] ?? Infinity)) weakIdx = j;
        }
      });
      let worstBelowIdx = -1;
      skillBelowPct.forEach((v, j) => {
        if (v !== null && (worstBelowIdx === -1 || v > (skillBelowPct[worstBelowIdx] ?? -Infinity))) {
          worstBelowIdx = j;
        }
      });
      return {
        name,
        studentCount: rowIdx.length,
        belowPct: worstBelowIdx >= 0 ? skillBelowPct[worstBelowIdx] : null,
        belowSkill: worstBelowIdx >= 0 ? SKILLS[worstBelowIdx] : null,
        strongSkill: strongIdx >= 0 && skillMeans[strongIdx] !== null ? { name: SKILLS[strongIdx], value: skillMeans[strongIdx]! } : null,
        weakSkill: weakIdx >= 0 && skillMeans[weakIdx] !== null ? { name: SKILLS[weakIdx], value: skillMeans[weakIdx]! } : null,
      };
    });
  }

  return {
    filename,
    tags: detectFileKeywords(filename),
    schoolCount: schools.size,
    studentCount: userIdx >= 0 ? usernames.size : dataRows.length,
    districts,
  };
}

export function decileBinIndex(v: number): number {
  if (v <= 10) return 0;
  return Math.min(9, Math.ceil(v / 10) - 1);
}

export function abilityBandIndex(v: number): number {
  if (v >= 100) return 9;
  return Math.max(0, Math.min(9, Math.floor(v / 10)));
}

export function csvEscape(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function parseNumericCell(s: string | null | undefined): number | null {
  if (s == null) return null;
  const cleaned = s.toString().replace(/[%,]/g, '').trim();
  if (cleaned === '' || cleaned === '—' || cleaned === '-' || cleaned.toLowerCase() === 'na') return null;
  const n = parseFloat(cleaned);
  return Number.isNaN(n) ? null : n;
}

export function triggerCsvDownload(rows: (string | number | null | undefined)[][], filename: string) {
  const csvText = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
