import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDimensionBreakdown,
  computeSkillCrossTab,
  normalizeCategoryLabel,
  normalizeGenderLabel,
} from './breakdowns.ts';
import {
  computeAllExtremes,
  computeNumericColumnRange,
  dedupeRows,
  detectRoleColumns,
  matchFrameworkQuestions,
  parseFrameworkRows,
  studentOverallSkillPercents,
} from './parser.ts';
import { createSampleDatasetBundle } from './sampleData.ts';

test('category and gender normalizers standardize common variants', () => {
  assert.equal(normalizeCategoryLabel('Bramhagupta'), 'Brahmagupta');
  assert.equal(normalizeCategoryLabel('bhaskara level'), 'Bhaskara');
  assert.equal(normalizeCategoryLabel(''), '#NA');
  assert.equal(normalizeGenderLabel('f'), 'Female');
  assert.equal(normalizeGenderLabel('Boy'), 'Male');
  assert.equal(normalizeGenderLabel('Other'), 'Other');
});

test('sample bundle produces breakdowns for Category, Language, Gender, Skill, and Geography', () => {
  const bundle = createSampleDatasetBundle();
  const rawHeader = bundle.prototypeRaw.rows[0];
  const { roleCols } = detectRoleColumns(rawHeader, {});
  assert.ok(roleCols.group >= 0);
  assert.ok(roleCols.language >= 0);
  assert.ok(roleCols.gender >= 0);
  assert.ok(roleCols.state >= 0);
  assert.ok(roleCols.district >= 0);

  const ded = dedupeRows(bundle.prototypeRaw.rows, roleCols.username);
  const { range } = computeNumericColumnRange(rawHeader, ded.studentsDeduped);
  const fwParsed = parseFrameworkRows(bundle.frameworkA.rows);
  const matched = matchFrameworkQuestions(
    { questionNames: fwParsed.names, vectors: fwParsed.vectors },
    rawHeader,
    range,
    {},
  );
  const extremes = computeAllExtremes(matched.identifiedQuestions);
  const skillMatrix = ded.studentsDeduped.map((r) =>
    studentOverallSkillPercents(r, matched.identifiedQuestions, extremes),
  );

  const catRes = computeDimensionBreakdown(ded.studentsDeduped, skillMatrix, matched.identifiedQuestions, roleCols, 'category', 40, 50, 'district', rawHeader);
  assert.deepEqual(catRes.groups.map((g) => g.name).sort(), ['Bhaskara', 'Brahmagupta']);

  const langRes = computeDimensionBreakdown(ded.studentsDeduped, skillMatrix, matched.identifiedQuestions, roleCols, 'language', 40, 50, 'district', rawHeader);
  assert.ok(langRes.groups.length >= 3);

  const genRes = computeDimensionBreakdown(ded.studentsDeduped, skillMatrix, matched.identifiedQuestions, roleCols, 'gender', 40, 50, 'district', rawHeader);
  assert.ok(genRes.groups.some((g) => g.name === 'Female'));
  assert.ok(genRes.groups.some((g) => g.name === 'Male'));

  const stateRes = computeDimensionBreakdown(ded.studentsDeduped, skillMatrix, matched.identifiedQuestions, roleCols, 'geography', 40, 50, 'state', rawHeader);
  assert.deepEqual(stateRes.groups.map((g) => g.name).sort(), ['Gujarat', 'Maharashtra']);

  const cross = computeSkillCrossTab(skillMatrix, catRes, 40, 50);
  assert.equal(cross.length, 8);
  assert.equal(cross[0].byGroup.length, 2);
});
