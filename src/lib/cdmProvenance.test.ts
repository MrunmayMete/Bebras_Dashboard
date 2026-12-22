import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCdmProvenance,
  computeCdmContextSignatures,
  validateCdmProvenance,
  type CdmContextInput,
} from './cdmProvenance';
import { getActiveSkillMatrix } from './cdm';
import { detectRoleColumns } from './parser';
import type { CdmResult, MatchedQuestion } from './types';

function makeBaseInput(overrides: Partial<CdmContextInput> = {}): CdmContextInput {
  const header = ['Username', 'School Name', 'Q1', 'Q2'];
  const rows = [
    header,
    ['s1', 'School A', '6', '9'],
    ['s2', 'School B', '0', '-2'],
    ['s3', 'School A', '6', '-2'],
  ];
  const roleCols = detectRoleColumns(header, {}).roleCols;
  const items: MatchedQuestion[] = [
    { name: 'Q1', colIndex: 2, fwIdx: 0, globalOrder: 0, tier: 'Easy', vector: [1, 0, 0, 0, 0, 0, 0, 0] },
    { name: 'Q2', colIndex: 3, fwIdx: 1, globalOrder: 1, tier: 'Medium', vector: [0, 1, 0, 0, 0, 0, 0, 0] },
  ];
  return {
    rawRows: rows,
    rawHeader: header,
    roleCols,
    datasetLabel: 'Dataset_A.csv',
    framework: {
      questionNames: ['Q1', 'Q2'],
      vectors: items.map((q) => q.vector),
    },
    resolvedQ: null,
    qMatrixLabel: 'Framework_v1.csv',
    identifiedQuestions: items,
    students: rows.slice(1),
    filterSnapshot: '[]',
    rule: 'auto',
    ...overrides,
  };
}

function makeFakeCdmResult(input: CdmContextInput, withProvenance = true): CdmResult {
  const sig = computeCdmContextSignatures(input);
  return {
    s: [0.1, 0.2],
    g: [0.15, 0.1],
    popProb: [0.5, 0.5],
    posterior: input.students.map(() => [0.5, 0.5]),
    patterns: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
    ],
    ideal: [
      [0, 0],
      [1, 1],
    ],
    loglik: -12.3,
    iterations: 5,
    marginals: input.students.map(() => [0.8, 0.4, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]),
    studentsUsed: input.students,
    itemsUsed: input.identifiedQuestions,
    filterSnapshot: input.filterSnapshot,
    rule: input.rule,
    ...(withProvenance ? { provenance: buildCdmProvenance(sig, '2026-12-22T00:00:00.000Z') } : {}),
  };
}

test('validateCdmProvenance returns none when no CDM result exists', () => {
  const sig = computeCdmContextSignatures(makeBaseInput());
  const v = validateCdmProvenance(null, sig);
  assert.equal(v.status, 'none');
  assert.equal(v.isValid, false);
  assert.deepEqual(v.mismatches, []);
});

test('same dataset, Q-matrix, cohort, filter, and rule validate as current', () => {
  const input = makeBaseInput();
  const result = makeFakeCdmResult(input);
  const v = validateCdmProvenance(result, computeCdmContextSignatures(input));
  assert.equal(v.status, 'current');
  assert.equal(v.isValid, true);
  assert.deepEqual(v.mismatches, []);
});

test('different raw dataset (even with identical filename and filterSnapshot) is stale', () => {
  const inputA = makeBaseInput();
  const resultA = makeFakeCdmResult(inputA);

  const rowsB = [
    ['Username', 'School Name', 'Q1', 'Q2'],
    ['s9', 'School Z', '0', '9'],
    ['s8', 'School Z', '6', '9'],
    ['s7', 'School Y', '0', '-2'],
  ];
  const inputB = makeBaseInput({
    rawRows: rowsB,
    students: rowsB.slice(1),
    datasetLabel: 'Dataset_A.csv', // intentionally identical filename!
  });
  const v = validateCdmProvenance(resultA, computeCdmContextSignatures(inputB));
  assert.equal(v.status, 'stale');
  assert.equal(v.isValid, false);
  assert.ok(v.mismatches.includes('dataset'));
  assert.ok(v.mismatches.includes('cohort'));
});

test('switching Dataset A -> B -> A recognizes A result as current when returning', () => {
  const inputA = makeBaseInput();
  const resultA = makeFakeCdmResult(inputA);

  const rowsB = [
    ['Username', 'School Name', 'Q1', 'Q2'],
    ['x1', 'School X', '0', '9'],
  ];
  const inputB = makeBaseInput({ rawRows: rowsB, students: rowsB.slice(1), datasetLabel: 'Dataset_B.csv' });

  assert.equal(validateCdmProvenance(resultA, computeCdmContextSignatures(inputB)).status, 'stale');
  assert.equal(validateCdmProvenance(resultA, computeCdmContextSignatures(inputA)).status, 'current');
});

test('column-role mapping change invalidates dataset signature', () => {
  const input = makeBaseInput();
  const result = makeFakeCdmResult(input);
  const changedRoles = { ...input.roleCols, school: 0 };
  const updated = makeBaseInput({ roleCols: changedRoles });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.ok(v.mismatches.includes('dataset'));
});

test('different Q-matrix (even with same label) is stale', () => {
  const input = makeBaseInput();
  const result = makeFakeCdmResult(input);
  const alteredItems = [
    { ...input.identifiedQuestions[0], vector: [1, 1, 0, 0, 0, 0, 0, 0] },
    input.identifiedQuestions[1],
  ];
  const updated = makeBaseInput({
    framework: { questionNames: ['Q1', 'Q2'], vectors: alteredItems.map((q) => q.vector) },
    identifiedQuestions: alteredItems,
  });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.ok(v.mismatches.includes('qMatrix'));
});

test('applying a resolved Q-matrix marks prior result stale', () => {
  const input = makeBaseInput();
  const result = makeFakeCdmResult(input);
  const updated = makeBaseInput({
    resolvedQ: {
      questionNames: ['Q1', 'Q2'],
      vectors: [
        [1, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 0, 0, 0, 0, 0, 0],
      ],
      sourceLabel: 'Majority vote',
    },
    qMatrixLabel: 'Majority vote',
  });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.ok(v.mismatches.includes('qMatrix'));
});

test('different binarization rule is stale', () => {
  const input = makeBaseInput({ rule: 'auto' });
  const result = makeFakeCdmResult(input);
  const updated = makeBaseInput({ rule: 'gt0' });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.deepEqual(v.mismatches, ['rule']);
});

test('different cohort (student removal or response change) is stale', () => {
  const input = makeBaseInput();
  const result = makeFakeCdmResult(input);
  const updated = makeBaseInput({ students: input.students.slice(0, 2) });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.ok(v.mismatches.includes('cohort'));
});

test('different filter snapshot is stale', () => {
  const input = makeBaseInput({ filterSnapshot: '[]' });
  const result = makeFakeCdmResult(input);
  const updated = makeBaseInput({ filterSnapshot: '[[1,["School A"]]]' });
  const v = validateCdmProvenance(result, computeCdmContextSignatures(updated));
  assert.equal(v.status, 'stale');
  assert.deepEqual(v.mismatches, ['filter']);
});

test('missing provenance is conservatively marked unavailable', () => {
  const input = makeBaseInput();
  const legacyResult = makeFakeCdmResult(input, false);
  const v = validateCdmProvenance(legacyResult, computeCdmContextSignatures(input));
  assert.equal(v.status, 'unavailable');
  assert.equal(v.isValid, false);
  assert.deepEqual(v.mismatches, []);
});

test('re-estimation with updated inputs returns current status', () => {
  const inputA = makeBaseInput({ rule: 'auto' });
  const oldResult = makeFakeCdmResult(inputA);
  const inputB = makeBaseInput({ rule: 'eqmax' });
  assert.equal(validateCdmProvenance(oldResult, computeCdmContextSignatures(inputB)).status, 'stale');
  const refreshed = makeFakeCdmResult(inputB);
  assert.equal(validateCdmProvenance(refreshed, computeCdmContextSignatures(inputB)).status, 'current');
});

test('getActiveSkillMatrix falls back to scoring matrix when validCdmResult is null', () => {
  const input = makeBaseInput();
  const scoring = input.students.map(() => [50, 50, 50, 50, 50, 50, 50, 50]);
  const out = getActiveSkillMatrix(input.students, scoring, 'cdm', null);
  assert.deepEqual(out, scoring);
});
