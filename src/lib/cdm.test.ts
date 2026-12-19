import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cdmAllPatterns,
  cdmBuildAgreementGrid,
  cdmBuildBinaryMatrix,
  cdmFitDINA,
  cdmIdealResponses,
  cdmMarginalMastery,
} from './cdm.ts';
import { parseFrameworkRows } from './parser.ts';
import { createSampleDatasetBundle } from './sampleData.ts';
import { verifyNumbersInText } from './verifyInsights.ts';

test('cdmBuildBinaryMatrix respects auto, gt0, and eqmax rules', () => {
  const students = [
    ['6', '0', '-2'],
    ['3', '9', '12'],
    ['', '9', '0'],
  ];
  const items = [{ colIndex: 0 }, { colIndex: 1 }, { colIndex: 2 }];
  const auto = cdmBuildBinaryMatrix(items, students, 'auto');
  assert.deepEqual(auto.X[0], [1, null, 0]);
  assert.deepEqual(auto.X[2], [null, 1, null]);

  const gt0 = cdmBuildBinaryMatrix(items, students, 'gt0');
  assert.deepEqual(gt0.X[0], [1, 0, 0]);
  assert.deepEqual(gt0.X[1], [1, 1, 1]);

  const eqmax = cdmBuildBinaryMatrix(items, students, 'eqmax');
  assert.deepEqual(eqmax.X[1], [0, 1, 1]);
});

test('cdm patterns, ideal responses, EM fit, and marginal mastery stay bounded', () => {
  const patterns = cdmAllPatterns(3);
  assert.equal(patterns.length, 8);
  const Q = [
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 1],
  ];
  const ideal = cdmIdealResponses(Q, patterns);
  assert.equal(ideal.length, 8);
  assert.equal(ideal[0][0], 0); // [0,0,0] lacks skill 0
  assert.equal(ideal[7][1], 1); // [1,1,1] has all skills

  const X: (number | null)[][] = [
    [1, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
    [1, 0, 0],
    [0, 0, 1],
  ];
  const fit = cdmFitDINA(X, Q, { maxIter: 20, tol: 1e-4 });
  assert.ok(Number.isFinite(fit.loglik));
  const marginals = cdmMarginalMastery(fit.posterior, fit.patterns, 3);
  assert.equal(marginals.length, X.length);
  marginals.forEach((row) =>
    row.forEach((p) => {
      assert.ok(p >= 0 && p <= 1 + 1e-9);
    }),
  );
});

test('cdmBuildAgreementGrid detects intentional sample Q-matrix disagreements', () => {
  const bundle = createSampleDatasetBundle();
  const a = parseFrameworkRows(bundle.frameworkA.rows);
  const b = parseFrameworkRows(bundle.frameworkB.rows);
  const grid = cdmBuildAgreementGrid(
    [
      { name: 'v1', questionNames: a.names, vectors: a.vectors },
      { name: 'v2', questionNames: b.names, vectors: b.vectors },
    ],
    bundle.prototypeRaw.rows[0],
  );
  assert.equal(grid.questions.length, 18);
  assert.equal(grid.disputedCount, 3);
  assert.equal(grid.unanimousCount, 18 * 8 - 3);
});

test('verifyNumbersInText flags invented numbers without touching valid ones', () => {
  const res = verifyNumbersInText('Mean score is 62.4% while invented stat is 99.1%.', {
    stats: [{ label: 'Mean', value: '62.4%' }],
    tables: [],
    notes: [],
  });
  assert.equal(res.flaggedCount, 1);
  assert.ok(res.segments.some((s) => s.unverified && s.text.includes('99.1')));
});
