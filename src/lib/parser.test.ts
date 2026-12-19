import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAllExtremes,
  computeNumericColumnRange,
  computeStudentTotalPercent,
  dedupeRows,
  detectFileKeywords,
  detectRoleFromName,
  matchFrameworkQuestions,
  normalizeScore,
  normalizeText,
  parseFrameworkRows,
  processSummaryFile,
  smartFindColumn,
  studentOverallSkillPercents,
} from './parser.ts';
import { createSampleDatasetBundle } from './sampleData.ts';
import { computeAllRecommendations } from './recommendations.ts';
import { DEFAULT_THRESHOLDS } from './types.ts';
import { detectRoleColumns } from './parser.ts';

test('keyword detection enforces word boundaries and normalizes spelling', () => {
  assert.equal(normalizeText('Team_Leader-Username.'), 'team leader username');
  assert.deepEqual(detectFileKeywords('Propagate_Bramhagupta_English_Raw_Data.csv'), [
    'Propagate',
    'Brahmagupta',
    'English',
  ]);
  // Should NOT match "Hindi" inside "Hindibluff"
  assert.deepEqual(detectFileKeywords('Hindibluff_Prototype.csv'), ['Prototype']);
  assert.equal(detectRoleFromName('My Framework v2.csv'), 'framework');
  assert.equal(detectRoleFromName('school_raw_data_2025.csv'), 'raw');
  assert.equal(detectRoleFromName('notes.csv'), null);
});

test('smartFindColumn prioritizes exact match over substring', () => {
  const header = ['Total Bonus', 'Total', 'Question One'];
  assert.equal(smartFindColumn(header, 'Total').col, 1);
  assert.equal(smartFindColumn(header, 'Total').type, 'exact');
});

test('dedupeRows keeps last duplicate and preserves blanks/placeholders separately', () => {
  const rows = [
    ['Username', 'Score'],
    ['u1', '10'],
    ['u1', '20'],
    ['', '5'],
    ['', '7'],
    ['NA', '1'],
    ['0', '2'],
  ];
  const res = dedupeRows(rows, 0);
  assert.equal(res.duplicatesRemoved, 1);
  assert.equal(res.blankUsernameRows, 2);
  assert.equal(res.placeholderUsernameRows.length, 2);
  assert.equal(res.studentsDeduped.length, 5);
  const keptU1 = res.studentsDeduped.find((r) => r[0] === 'u1');
  assert.equal(keptU1?.[1], '20');
});

test('Bebras scoring normalizes sum-first and clamps safely', () => {
  assert.equal(normalizeScore(5, 5, 5), null);
  assert.equal(normalizeScore(100, 0, 10), 100);
  assert.equal(normalizeScore(-20, 0, 10), 0);

  const bundle = createSampleDatasetBundle();
  const rawHeader = bundle.prototypeRaw.rows[0];
  const fwParsed = parseFrameworkRows(bundle.frameworkA.rows);
  const { range } = computeNumericColumnRange(rawHeader, bundle.prototypeRaw.rows.slice(1));
  const matched = matchFrameworkQuestions(
    { questionNames: fwParsed.names, vectors: fwParsed.vectors },
    rawHeader,
    range,
    {},
  );
  assert.equal(matched.identifiedQuestions.length, 18);
  const extremes = computeAllExtremes(matched.identifiedQuestions);
  const row = bundle.prototypeRaw.rows[1];
  const skills = studentOverallSkillPercents(row, matched.identifiedQuestions, extremes);
  assert.equal(skills.length, 8);
  skills.forEach((v) => {
    if (v !== null) assert.ok(v >= 0 && v <= 100);
  });
  const totalPct = computeStudentTotalPercent(row, matched.identifiedQuestions);
  assert.ok(totalPct !== null && totalPct >= 0 && totalPct <= 100);
});

test('sample bundle produces rich recommendations and summary output', () => {
  const bundle = createSampleDatasetBundle();
  const rawHeader = bundle.prototypeRaw.rows[0];
  const { roleCols } = detectRoleColumns(rawHeader, {});
  const deduped = dedupeRows(bundle.prototypeRaw.rows, roleCols.username);
  assert.equal(deduped.duplicatesRemoved, 3);
  const fwParsed = parseFrameworkRows(bundle.frameworkA.rows);
  const fw = { questionNames: fwParsed.names, vectors: fwParsed.vectors };
  const { range } = computeNumericColumnRange(rawHeader, deduped.studentsDeduped);
  const matched = matchFrameworkQuestions(
    fw,
    rawHeader,
    range,
    {},
  );
  const extremes = computeAllExtremes(matched.identifiedQuestions);
  const skillMatrix = deduped.studentsDeduped.map((r) =>
    studentOverallSkillPercents(r, matched.identifiedQuestions, extremes),
  );
  const tierPercents = deduped.studentsDeduped.map(() => ({
    Easy: skillMatrix[0],
    Medium: skillMatrix[0],
    Hard: skillMatrix[0],
  }));

  const recs = computeAllRecommendations({
    students: deduped.studentsDeduped,
    roleCols,
    skillMatrix,
    tierPercents,
    identifiedQuestions: matched.identifiedQuestions,
    allMatched: matched.allMatched,
    thresholds: DEFAULT_THRESHOLDS,
    masterySource: 'scoring',
    cdmResult: null,
    compareQInfo: { disputedCount: 3, unanimousCount: 141, totalCells: 144, questionCount: 18 },
    ttestRuns: [],
  });
  assert.ok(recs.length >= 15);

  const summary = processSummaryFile(bundle.prototypeRaw.rows, bundle.prototypeRaw.label, fw, 40);
  assert.ok(summary !== null);
  assert.equal(summary.schoolCount, 12);
  assert.ok(summary.districts.length >= 4);
});
