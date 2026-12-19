import assert from 'node:assert/strict';
import test from 'node:test';
import {
  annotateDendrogramNode,
  computeManualClusters,
  fTestPValue,
  hierarchicalCluster,
  mean,
  median,
  mode,
  pearson,
  runTwoSampleTTest,
  stdDev,
  tCritical,
  tTestPValue,
  unionFind,
  variance,
} from './stats.ts';

test('basic descriptive stats handle values and empty arrays', () => {
  assert.equal(mean([]), null);
  assert.equal(mean([2, 4, 6]), 4);
  assert.equal(median([10, 2, 6]), 6);
  assert.equal(median([10, 2, 6, 8]), 7);
  assert.equal(mode([1, 2, 2, 3]), 2);
  assert.ok(Math.abs(variance([2, 4, 4, 4, 5, 5, 7, 9]) - 4.57142857) < 1e-5);
  assert.ok(Math.abs(stdDev([2, 4, 4, 4, 5, 5, 7, 9]) - Math.sqrt(32 / 7)) < 1e-6);
});

test('pearson correlation matches textbook values', () => {
  assert.ok(Math.abs((pearson([1, 2, 3, 4], [2, 4, 6, 8]) ?? 0) - 1) < 1e-9);
  assert.ok(Math.abs((pearson([1, 2, 3, 4], [8, 6, 4, 2]) ?? 0) + 1) < 1e-9);
  assert.equal(pearson([5, 5, 5], [1, 2, 3]), null);
});

test('t-test, f-test, and tCritical match textbook benchmarks', () => {
  assert.ok(Math.abs(tCritical(10, 0.05) - 2.228) < 0.005);
  assert.ok(Math.abs(tCritical(30, 0.05) - 2.042) < 0.005);
  assert.ok(tTestPValue(0, 10) > 0.99);
  assert.ok(tTestPValue(3.5, 20) < 0.005);
  assert.ok(fTestPValue(1, 10, 10) > 0.99);
  const res = runTwoSampleTTest('Total', 'A', [10, 12, 11, 13, 12], 'B', [20, 22, 21, 23, 22]);
  assert.ok(res !== null);
  assert.equal(res.sig, true);
  assert.equal(res.higherName, 'B');
  assert.ok(Math.abs(res.diff - -10) < 1e-9);
  assert.ok(res.pValue < 0.001);
  assert.ok(res.cohensD < -5);
});

test('unionFind and hierarchical clustering produce consistent groups', () => {
  const uf = unionFind(4);
  uf.union(0, 1);
  uf.union(2, 3);
  assert.equal(uf.find(0), uf.find(1));
  assert.notEqual(uf.find(0), uf.find(2));

  const vals = [1, 2, 20, 21];
  const root = hierarchicalCluster(['s0', 's1', 's2', 's3'], (i, j) => Math.abs(vals[i] - vals[j]));
  assert.ok(root !== null);
  assert.equal(root.type, 'merge');
  annotateDendrogramNode(root, {}, { s0: 1, s1: 1, s2: 1, s3: 1 });
  const groups = computeManualClusters(root, new Set([root.left!.id, root.right!.id]));
  assert.equal(groups.length, 2);
});
