import test from 'node:test';
import assert from 'node:assert/strict';
import { getNavMeta, isNavItemDatasetReady, NAV_GROUPS, resolveWorkspaceTab, shouldShowFilterBar } from './navigation';

test('NAV_GROUPS defines the five canonical groups in exact order', () => {
  assert.deepEqual(
    NAV_GROUPS.map((g) => g.label),
    ['Setup', 'Learner Mastery', 'Test Quality', 'Compare & Act', 'System'],
  );
});

test('all navigation item IDs are unique and instructions are single-line', () => {
  const seen = new Set<string>();
  for (const group of NAV_GROUPS) {
    assert.ok(group.items.length > 0, `group ${group.label} should not be empty`);
    for (const item of group.items) {
      assert.equal(seen.has(item.id), false, `duplicate nav id: ${item.id}`);
      seen.add(item.id);
      assert.ok(item.label.trim().length > 0, `empty label for ${item.id}`);
      assert.ok(item.instruction.trim().length > 0, `empty instruction for ${item.id}`);
      assert.equal(item.instruction.includes('\n'), false, `instruction must be one line for ${item.id}`);
    }
  }
  assert.equal(seen.size, 16);
});

test('resolveWorkspaceTab maps legacy dashboard and breakdown routes accurately', () => {
  assert.equal(resolveWorkspaceTab('dashboard'), 'cohort');
  assert.equal(resolveWorkspaceTab('dashboard', 'overall'), 'cohort');
  assert.equal(resolveWorkspaceTab('dashboard', 'schools'), 'schools');
  assert.equal(resolveWorkspaceTab('dashboard', 'clusters'), 'schools');
  assert.equal(resolveWorkspaceTab('dashboard', 'patterns'), 'correlations');
  assert.equal(resolveWorkspaceTab('dashboard', 'dimensions'), 'demographics');
  assert.equal(resolveWorkspaceTab('breakdown'), 'demographics');
  assert.equal(resolveWorkspaceTab('breakdown', 'category'), 'categories');
  assert.equal(resolveWorkspaceTab('items'), 'items');
  assert.equal(resolveWorkspaceTab('cdm'), 'cdm');
});

test('getNavMeta resolves group and label for canonical and legacy tabs', () => {
  const cdm = getNavMeta('cdm');
  assert.equal(cdm.groupLabel, 'Test Quality');
  assert.equal(cdm.label, 'CDM Model Studio');

  const legacy = getNavMeta('dashboard');
  assert.equal(legacy.id, 'cohort');
  assert.equal(legacy.groupLabel, 'Learner Mastery');
  assert.equal(legacy.label, 'Cohort Overview');
});

test('isNavItemDatasetReady enforces requiresDataset without hiding setup or system routes', () => {
  const uploadItem = NAV_GROUPS[0].items.find((i) => i.id === 'upload')!;
  const itemsItem = NAV_GROUPS[2].items.find((i) => i.id === 'items')!;
  const aboutItem = NAV_GROUPS[4].items.find((i) => i.id === 'about')!;

  assert.equal(isNavItemDatasetReady(uploadItem, false, false), true);
  assert.equal(isNavItemDatasetReady(aboutItem, false, false), true);

  assert.equal(isNavItemDatasetReady(itemsItem, false, false), false);
  assert.equal(isNavItemDatasetReady(itemsItem, true, false), false);
  assert.equal(isNavItemDatasetReady(itemsItem, false, true), false);
  assert.equal(isNavItemDatasetReady(itemsItem, true, true), true);
});

test('shouldShowFilterBar keeps setup and system views calm while showing filters on analytical pages', () => {
  assert.equal(shouldShowFilterBar('upload'), false);
  assert.equal(shouldShowFilterBar('config'), false);
  assert.equal(shouldShowFilterBar('thresholds'), false);
  assert.equal(shouldShowFilterBar('log'), false);
  assert.equal(shouldShowFilterBar('about'), false);

  assert.equal(shouldShowFilterBar('cohort'), true);
  assert.equal(shouldShowFilterBar('students'), true);
  assert.equal(shouldShowFilterBar('schools'), true);
  assert.equal(shouldShowFilterBar('categories'), true);
  assert.equal(shouldShowFilterBar('demographics'), true);
  assert.equal(shouldShowFilterBar('blueprint'), true);
  assert.equal(shouldShowFilterBar('correlations'), true);
  assert.equal(shouldShowFilterBar('items'), true);
  assert.equal(shouldShowFilterBar('cdm'), true);
  assert.equal(shouldShowFilterBar('ttest'), true);
  assert.equal(shouldShowFilterBar('recommendations'), true);
});
