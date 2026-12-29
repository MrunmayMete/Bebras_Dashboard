import type { TabId, WorkspaceTabId } from './types';

export type NavGroupId = 'setup' | 'learner' | 'quality' | 'compare' | 'system';

export interface NavItemConfig {
  id: WorkspaceTabId;
  label: string;
  instruction: string;
  iconKey:
    | 'upload'
    | 'sliders'
    | 'layout'
    | 'users'
    | 'building'
    | 'layers'
    | 'globe'
    | 'grid'
    | 'network'
    | 'scale'
    | 'activity'
    | 'compare'
    | 'lightbulb'
    | 'gauge'
    | 'file'
    | 'book';
  requiresDataset?: boolean;
}

export interface NavGroupConfig {
  id: NavGroupId;
  label: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'setup',
    label: 'Setup',
    items: [
      {
        id: 'upload',
        label: 'Data Upload',
        instruction: 'Drop raw scores and a Q-matrix framework file, or load sample data.',
        iconKey: 'upload',
      },
      {
        id: 'config',
        label: 'Configuration',
        instruction: 'Verify detected column roles and question matches for the active dataset.',
        iconKey: 'sliders',
      },
    ],
  },
  {
    id: 'learner',
    label: 'Learner Mastery',
    items: [
      {
        id: 'cohort',
        label: 'Cohort Overview',
        instruction: 'Review overall performance, skills, difficulty tiers, and support needs.',
        iconKey: 'layout',
        requiresDataset: true,
      },
      {
        id: 'students',
        label: 'Per-Student Mastery',
        instruction: 'See which specific skills each student falls below the mastery cutoff in.',
        iconKey: 'users',
        requiresDataset: true,
      },
      {
        id: 'schools',
        label: 'Per-School Mastery',
        instruction: 'Compare school-level performance, skill clusters, and bright-spot schools.',
        iconKey: 'building',
        requiresDataset: true,
      },
      {
        id: 'categories',
        label: 'Per-Category Mastery',
        instruction: 'Inspect performance across contest categories with cohort context.',
        iconKey: 'layers',
        requiresDataset: true,
      },
      {
        id: 'demographics',
        label: 'Demographic & Geography',
        instruction: 'Explore outcomes across language, gender, skill, and regional groups.',
        iconKey: 'globe',
        requiresDataset: true,
      },
    ],
  },
  {
    id: 'quality',
    label: 'Test Quality',
    items: [
      {
        id: 'blueprint',
        label: 'Test Blueprint & Skills',
        instruction: 'Check how questions map across the eight skills and difficulty tiers.',
        iconKey: 'grid',
        requiresDataset: true,
      },
      {
        id: 'correlations',
        label: 'Skill Correlations',
        instruction: 'Inspect observed correlations and learning patterns between skills.',
        iconKey: 'network',
        requiresDataset: true,
      },
      {
        id: 'items',
        label: 'Item Quality',
        instruction: 'Review classical discrimination alongside CDM item parameters without combining them.',
        iconKey: 'scale',
        requiresDataset: true,
      },
      {
        id: 'cdm',
        label: 'CDM Model Studio',
        instruction: 'Fit the DINA model and resolve Q-matrix disagreements for downstream views.',
        iconKey: 'activity',
        requiresDataset: true,
      },
    ],
  },
  {
    id: 'compare',
    label: 'Compare & Act',
    items: [
      {
        id: 'ttest',
        label: 'Group Comparisons',
        instruction: 'Compare two raw datasets using statistical hypothesis tests and effect sizes.',
        iconKey: 'compare',
      },
      {
        id: 'recommendations',
        label: 'Recommendations',
        instruction: 'Filter findings below, select items, and print your action summary.',
        iconKey: 'lightbulb',
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      {
        id: 'thresholds',
        label: 'Thresholds',
        instruction: 'Adjust scoring benchmarks, mastery cutoffs, and support alert limits.',
        iconKey: 'gauge',
      },
      {
        id: 'log',
        label: 'Logs',
        instruction: 'Audit file parsing, deduplication counts, and active column mappings.',
        iconKey: 'file',
      },
      {
        id: 'about',
        label: 'About',
        instruction: 'Read how Bebras skills, scoring rules, and analysis methods are defined.',
        iconKey: 'book',
      },
    ],
  },
];

export interface NavMeta {
  id: WorkspaceTabId;
  groupId: NavGroupId;
  groupLabel: string;
  label: string;
  instruction: string;
}

const NAV_META_MAP = new Map<WorkspaceTabId, NavMeta>();
for (const group of NAV_GROUPS) {
  for (const item of group.items) {
    NAV_META_MAP.set(item.id, {
      id: item.id,
      groupId: group.id,
      groupLabel: group.label,
      label: item.label,
      instruction: item.instruction,
    });
  }
}

export function resolveWorkspaceTab(tab: TabId, navKey?: string): WorkspaceTabId {
  if (tab === 'dashboard') {
    if (navKey === 'schools' || navKey === 'clusters') return 'schools';
    if (navKey === 'patterns') return 'correlations';
    if (navKey === 'dimensions') return 'demographics';
    return 'cohort';
  }
  if (tab === 'breakdown') {
    if (navKey === 'category') return 'categories';
    return 'demographics';
  }
  return tab;
}

export function getNavMeta(tab: TabId): NavMeta {
  const id = resolveWorkspaceTab(tab);
  return NAV_META_MAP.get(id) ?? NAV_META_MAP.get('upload')!;
}

export function isNavItemDatasetReady(
  item: Pick<NavItemConfig, 'requiresDataset'>,
  hasRaw: boolean,
  hasFramework: boolean,
): boolean {
  return !item.requiresDataset || (hasRaw && hasFramework);
}

export function shouldShowFilterBar(tab: WorkspaceTabId): boolean {
  return tab !== 'upload' && tab !== 'config' && tab !== 'thresholds' && tab !== 'log' && tab !== 'about';
}
