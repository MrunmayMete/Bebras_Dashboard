import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  appendExportMetadata,
  assembleCdmContextSignatures,
  buildCdmExportMetadata,
  buildCdmProvenance,
  canGenerateCdmInsight,
  canUseCdmAsCurrentEvidence,
  computeCdmContextSignatures,
  computeCohortSignature,
  computeDatasetSignature,
  computeQMatrixSignature,
  hasCompleteProvenance,
  prepareCdmStudentExport,
  sha256Hex,
  validateCdmProvenance,
  type CdmContextInput,
} from './cdmProvenance';
import { getActiveSkillMatrix } from './cdm';
import { detectRoleColumns } from './parser';
import type { CdmProvenance, CdmResult, MatchedQuestion } from './types';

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

test('pure-JS sha256Hex matches node:crypto SHA-256 across empty, short, multi-block, and Unicode inputs', () => {
  const vectors = [
    '',
    'abc',
    'The quick brown fox jumps over the lazy dog'.repeat(4),
    'Bebras skills: αβγ · 日本語 · 🏫',
    'boundary-test-55-bytes-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'boundary-test-56-bytes-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'boundary-test-64-bytes-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  ];
  for (const text of vectors) {
    const expected = createHash('sha256').update(text, 'utf8').digest('hex');
    assert.equal(sha256Hex(text), expected);
  }
});

test('SHA-256 dataset signatures prevent field-boundary collisions', () => {
  const base = makeBaseInput();
  const rows1 = [
    ['Username', 'School Name', 'Q1', 'Q2'],
    ['ab', 'c', '6', '9'],
  ];
  const rows2 = [
    ['Username', 'School Name', 'Q1', 'Q2'],
    ['a', 'bc', '6', '9'],
  ];
  const sig1 = computeDatasetSignature(rows1, base.rawHeader, base.roleCols);
  const sig2 = computeDatasetSignature(rows2, base.rawHeader, base.roleCols);
  assert.match(sig1, /^sha256:[0-9a-f]{64}$/);
  assert.match(sig2, /^sha256:[0-9a-f]{64}$/);
  assert.notEqual(sig1, sig2);
});

test('separate dataset, Q-matrix, and cohort signatures stay independent and match full assembly', () => {
  const input = makeBaseInput();
  const dsA = computeDatasetSignature(input.rawRows, input.rawHeader, input.roleCols);
  const qmA = computeQMatrixSignature(input.framework, input.resolvedQ, input.identifiedQuestions);
  const coA = computeCohortSignature(input.students, input.identifiedQuestions);

  const assembled = assembleCdmContextSignatures({
    datasetSignature: dsA,
    datasetLabel: input.datasetLabel,
    qMatrixSignature: qmA,
    qMatrixLabel: input.qMatrixLabel,
    cohortSignature: coA,
    cohortSize: input.students.length,
    itemCount: input.identifiedQuestions.length,
    filterSnapshot: input.filterSnapshot,
    rule: input.rule,
  });
  assert.deepEqual(assembled, computeCdmContextSignatures(input));

  // Changing filter/cohort or rule must NOT alter dataset or Q-matrix signatures
  const filteredStudents = input.students.slice(0, 1);
  assert.equal(computeDatasetSignature(input.rawRows, input.rawHeader, input.roleCols), dsA);
  assert.equal(computeQMatrixSignature(input.framework, input.resolvedQ, input.identifiedQuestions), qmA);
  assert.notEqual(computeCohortSignature(filteredStudents, input.identifiedQuestions), coA);

  // Changing raw dataset alters dataset signature without altering Q-matrix signature
  const altRows = [input.rawHeader, ['z1', 'School Z', '0', '9']];
  assert.notEqual(computeDatasetSignature(altRows, input.rawHeader, input.roleCols), dsA);
  assert.equal(computeQMatrixSignature(input.framework, input.resolvedQ, input.identifiedQuestions), qmA);
});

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
    datasetLabel: 'Dataset_A.csv',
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

test('different binarization rule and filter snapshot are stale', () => {
  const input = makeBaseInput({ rule: 'auto', filterSnapshot: '[]' });
  const result = makeFakeCdmResult(input);

  const ruleV = validateCdmProvenance(result, computeCdmContextSignatures(makeBaseInput({ rule: 'gt0' })));
  assert.equal(ruleV.status, 'stale');
  assert.deepEqual(ruleV.mismatches, ['rule']);

  const filterV = validateCdmProvenance(
    result,
    computeCdmContextSignatures(makeBaseInput({ filterSnapshot: '[[1,["School A"]]]' })),
  );
  assert.equal(filterV.status, 'stale');
  assert.deepEqual(filterV.mismatches, ['filter']);
});

test('hasCompleteProvenance and validateCdmProvenance reject missing, legacy, and malformed provenance', () => {
  const input = makeBaseInput();
  const validResult = makeFakeCdmResult(input);
  const validProv = validResult.provenance as CdmProvenance;
  const current = computeCdmContextSignatures(input);

  assert.equal(hasCompleteProvenance(validProv), true);
  assert.equal(hasCompleteProvenance(null), false);
  assert.equal(hasCompleteProvenance(undefined), false);
  assert.equal(hasCompleteProvenance('bad'), false);

  const badCases: Array<Record<string, unknown>> = [
    { ...validProv, schemaVersion: 2 },
    { ...validProv, modelType: 'dino' },
    { ...validProv, rule: 'median' },
    { ...validProv, status: 'running' },
    { ...validProv, datasetSignature: '8f1a2b3c:120' }, // legacy 32-bit FNV-1a rejected
    { ...validProv, qMatrixSignature: 'sha256:nothex' },
    { ...validProv, cohortSignature: 'sha256:1234' },
    { ...validProv, datasetLabel: 42 },
    { ...validProv, qMatrixLabel: null },
    { ...validProv, filterSnapshot: {} },
    { ...validProv, cohortSize: 0 },
    { ...validProv, cohortSize: -3 },
    { ...validProv, cohortSize: 2.5 },
    { ...validProv, cohortSize: Number.NaN },
    { ...validProv, itemCount: 0 },
    { ...validProv, estimatedAt: 'not-a-date' },
    { ...validProv, estimatedAt: '' },
  ];

  for (const bad of badCases) {
    assert.equal(hasCompleteProvenance(bad), false, `expected invalid provenance for ${JSON.stringify(bad)}`);
    const v = validateCdmProvenance({ ...validResult, provenance: bad as unknown as CdmProvenance }, current);
    assert.equal(v.status, 'unavailable');
    assert.equal(v.isValid, false);
  }

  // Internal inconsistency between result and provenance record
  const mismatchedRule: CdmResult = { ...validResult, rule: 'gt0' };
  assert.equal(validateCdmProvenance(mismatchedRule, current).status, 'unavailable');

  const mismatchedCohort: CdmResult = { ...validResult, studentsUsed: input.students.slice(0, 1) };
  assert.equal(validateCdmProvenance(mismatchedCohort, current).status, 'unavailable');

  const mismatchedItems: CdmResult = { ...validResult, itemsUsed: input.identifiedQuestions.slice(0, 1) };
  assert.equal(validateCdmProvenance(mismatchedItems, current).status, 'unavailable');
});

test('stale or unavailable CDM results block exports and AI insights; current results attach provenance metadata', () => {
  const input = makeBaseInput({ rule: 'auto' });
  const result = makeFakeCdmResult(input);
  const currentVal = validateCdmProvenance(result, computeCdmContextSignatures(input));
  const staleVal = validateCdmProvenance(result, computeCdmContextSignatures(makeBaseInput({ rule: 'gt0' })));
  const legacyResult = makeFakeCdmResult(input, false);
  const unavailableVal = validateCdmProvenance(legacyResult, computeCdmContextSignatures(input));

  // AI insight evidence guards
  assert.equal(canUseCdmAsCurrentEvidence(currentVal), true);
  assert.equal(canGenerateCdmInsight(result, currentVal), true);
  assert.equal(canUseCdmAsCurrentEvidence(staleVal), false);
  assert.equal(canGenerateCdmInsight(result, staleVal), false);
  assert.equal(canUseCdmAsCurrentEvidence(unavailableVal), false);
  assert.equal(canGenerateCdmInsight(legacyResult, unavailableVal), false);
  assert.equal(canGenerateCdmInsight(null, currentVal), false);

  const baseBuilder = () => [
    ['Username', 'Q1'],
    ['s1', 6],
  ];

  // Stale & unavailable exports blocked
  const staleExport = prepareCdmStudentExport(result, staleVal, baseBuilder);
  assert.equal(staleExport.allowed, false);
  assert.deepEqual(staleExport.rows, []);
  assert.match(staleExport.reason, /stale/i);

  const unavailExport = prepareCdmStudentExport(legacyResult, unavailableVal, baseBuilder);
  assert.equal(unavailExport.allowed, false);
  assert.deepEqual(unavailExport.rows, []);

  // Current export allowed with full provenance metadata columns
  const okExport = prepareCdmStudentExport(result, currentVal, baseBuilder);
  assert.equal(okExport.allowed, true);
  assert.equal(okExport.rows.length, 2);
  const headers = okExport.rows[0] as string[];
  const values = okExport.rows[1] as string[];
  assert.equal(values[headers.indexOf('CDM_Validity_Status')], 'current');
  assert.equal(values[headers.indexOf('CDM_Model')], 'dina');
  assert.equal(values[headers.indexOf('CDM_Dataset')], 'Dataset_A.csv');
  assert.equal(values[headers.indexOf('CDM_QMatrix')], 'Framework_v1.csv');
  assert.equal(values[headers.indexOf('CDM_Rule')], 'auto');
  assert.equal(values[headers.indexOf('CDM_DatasetSignature')], result.provenance?.datasetSignature);

  // Stale export metadata omits stale model/signature fields
  const staleMeta = buildCdmExportMetadata(staleVal, result.provenance);
  assert.deepEqual(staleMeta, { CDM_Validity_Status: 'stale' });
  const appended = appendExportMetadata(baseBuilder(), staleMeta);
  assert.deepEqual(appended[0], ['Username', 'Q1', 'CDM_Validity_Status']);
  assert.deepEqual(appended[1], ['s1', 6, 'stale']);
});

test('getActiveSkillMatrix falls back to scoring matrix when validCdmResult is null', () => {
  const input = makeBaseInput();
  const scoring = input.students.map(() => [50, 50, 50, 50, 50, 50, 50, 50]);
  const out = getActiveSkillMatrix(input.students, scoring, 'cdm', null);
  assert.deepEqual(out, scoring);
});
