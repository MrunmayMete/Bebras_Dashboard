export const SKILLS = [
  'Abstraction',
  'Pattern Recognition',
  'Decomposition',
  'Logical Reasoning',
  'Evaluation',
  'Algorithmic Thinking',
  'Sequencing',
  'Debugging',
] as const;

export type SkillName = (typeof SKILLS)[number];

export const TIER_ORDER = ['Easy', 'Medium', 'Hard'] as const;
export type TierName = (typeof TIER_ORDER)[number];

export const BEBRAS_TIER_POINTS: Record<TierName, { correct: number; wrong: number }> = {
  Easy: { correct: 6, wrong: 0 },
  Medium: { correct: 9, wrong: -2 },
  Hard: { correct: 12, wrong: -4 },
};

export const DECILE_LABELS = [
  '0-10',
  '11-20',
  '21-30',
  '31-40',
  '41-50',
  '51-60',
  '61-70',
  '71-80',
  '81-90',
  '91-100',
] as const;

export const CHART_COLORS = [
  '#245343',
  '#b87333',
  '#355f7d',
  '#5f458c',
  '#9b4728',
  '#7c824f',
  '#a87424',
  '#3f7d8c',
] as const;

export const USERNAME_PLACEHOLDERS = new Set([
  'na',
  'n/a',
  'n.a',
  'n.a.',
  'nil',
  'null',
  'none',
  '-',
  '--',
  '0',
  'test',
  'xx',
  'xxx',
  'unknown',
  '.',
  'notavailable',
  'not available',
]);

export type RoleKey =
  | 'username'
  | 'firstname'
  | 'lastname'
  | 'language'
  | 'gender'
  | 'achievement'
  | 'school'
  | 'standard'
  | 'group'
  | 'state'
  | 'district'
  | 'pm'
  | 'instructor'
  | 'lead'
  | 'total';

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  substrList?: string[];
  substr?: string;
  fixed?: number;
}

export const ROLE_DEFS: RoleDefinition[] = [
  { key: 'username', label: 'Username', substrList: ['team leader username', 'username'] },
  { key: 'firstname', label: 'First name', substrList: ['firstname', 'first name'] },
  { key: 'lastname', label: 'Last name', substrList: ['lastname', 'last name'] },
  { key: 'language', label: 'Language', substrList: ['language', 'medium', 'lang'] },
  { key: 'gender', label: 'Gender', substrList: ['gender', 'sex'] },
  { key: 'achievement', label: 'Achievement', substr: 'achievement' },
  { key: 'school', label: 'School Name', substr: 'school name' },
  { key: 'standard', label: 'Standard', substr: 'standard' },
  { key: 'group', label: 'Group / Category', substrList: ['category', 'group'], fixed: 0 },
  { key: 'state', label: 'State', substr: 'state' },
  { key: 'district', label: 'District', substr: 'district' },
  { key: 'pm', label: 'Program Manager', substr: 'pm' },
  { key: 'instructor', label: 'Instructor', substrList: ['instructor', 'tt'] },
  { key: 'lead', label: 'Lead', substr: 'lead' },
  { key: 'total', label: 'Total score', substr: 'total' },
];

export type WorkspaceTabId =
  | 'upload'
  | 'config'
  | 'cohort'
  | 'students'
  | 'schools'
  | 'categories'
  | 'demographics'
  | 'blueprint'
  | 'correlations'
  | 'items'
  | 'cdm'
  | 'ttest'
  | 'recommendations'
  | 'thresholds'
  | 'log'
  | 'about';

export type TabId = WorkspaceTabId | 'dashboard' | 'breakdown';

export type LogLevel = 'info' | 'ok' | 'warn' | 'err';
export type LogPhase = 'raw' | 'framework' | 'match' | 'cdm';

export interface LogEntry {
  phase: LogPhase;
  text: string;
  level: LogLevel;
}

export interface CsvLibraryEntry {
  id: number;
  label: string;
  rows: string[][];
  role: 'raw' | 'framework';
}

export interface PendingXlsxSheet {
  id: number;
  label: string;
  rows: string[][];
  suggestedRole: 'raw' | 'framework' | null;
}

export interface PendingUnassignedFile {
  id: number;
  label: string;
  rows: string[][];
}

export interface FrameworkData {
  questionNames: string[];
  vectors: number[][];
}

export interface FrameworkCandidate {
  id: number;
  label: string;
  rows: string[][];
  questionNames: string[];
  vectors: number[][];
}

export interface MatchedQuestion {
  name: string;
  colIndex: number;
  vector: number[];
  fwIdx: number;
  globalOrder: number;
  tier: TierName | null;
}

export interface DuplicateGroup {
  username: string;
  rows: string[][];
  keptRow: string[];
}

export interface PlaceholderUsernameRow {
  value: string;
  row: string[];
}

export interface NumericColRange {
  start: number;
  end: number;
  indices: number[];
}

export type RoleColumns = Record<RoleKey, number>;

export type MasterySource = 'scoring' | 'cdm';
export type SchoolClusterMetric = 'pct' | 'euclidean' | 'hamming';
export type SchoolClusterMode = 'auto' | 'manual';
export type CdmBinarizeRule = 'auto' | 'gt0' | 'eqmax';

export interface ThresholdSettings {
  benchmark: number;
  masteryThreshold: number;
  schoolClusterMetric: SchoolClusterMetric;
  schoolClusterMode: SchoolClusterMode;
  schoolClusterThreshold: number;
  schoolClusterEuclideanThreshold: number;
  schoolClusterHammingThreshold: number;
  skillClusterThreshold: number;
  outperformMargin: number;
  cdmBinarizeRule: CdmBinarizeRule;
}

export const DEFAULT_THRESHOLDS: ThresholdSettings = {
  benchmark: 40,
  masteryThreshold: 50,
  schoolClusterMetric: 'pct',
  schoolClusterMode: 'auto',
  schoolClusterThreshold: 12,
  schoolClusterEuclideanThreshold: 35,
  schoolClusterHammingThreshold: 2,
  skillClusterThreshold: 0.5,
  outperformMargin: 10,
  cdmBinarizeRule: 'auto',
};

export interface TierExtremes {
  Easy: { min: number[]; max: number[] };
  Medium: { min: number[]; max: number[] };
  Hard: { min: number[]; max: number[] };
}

export interface StudentTierPercents {
  Easy: (number | null)[];
  Medium: (number | null)[];
  Hard: (number | null)[];
}

export interface DendrogramNode {
  type: 'leaf' | 'merge';
  name?: string;
  index?: number;
  distance?: number;
  left?: DendrogramNode;
  right?: DendrogramNode;
  leaves: number[];
  id: string;
  count: number;
  students: number;
  strongIdx: number;
  weakIdx: number;
  profile: (number | null)[];
  leafNames: string[];
}

export interface CdmProvenance {
  schemaVersion: 1;
  modelType: 'dina';
  datasetSignature: string;
  datasetLabel: string;
  qMatrixSignature: string;
  qMatrixLabel: string;
  cohortSignature: string;
  cohortSize: number;
  itemCount: number;
  filterSnapshot: string;
  rule: CdmBinarizeRule;
  estimatedAt: string;
  status: 'completed';
}

export interface CdmResult {
  s: number[];
  g: number[];
  popProb: number[];
  posterior: number[][];
  patterns: number[][];
  ideal: number[][];
  loglik: number;
  iterations: number;
  marginals: number[][];
  studentsUsed: string[][];
  itemsUsed: MatchedQuestion[];
  filterSnapshot: string;
  rule: CdmBinarizeRule;
  provenance?: CdmProvenance;
}

export interface CompareQInfo {
  disputedCount: number;
  unanimousCount: number;
  totalCells: number;
  questionCount: number;
}

export interface ResolvedQMatrix {
  questionNames: string[];
  vectors: number[][];
  sourceLabel: string;
}

export interface TtestColumnStat {
  colLabel: string;
  nameA: string;
  nameB: string;
  dataA: number[];
  dataB: number[];
  n1: number;
  n2: number;
  m1: number;
  m2: number;
  sd1: number;
  sd2: number;
  F: number;
  fP: number;
  equalVarAssumed: boolean;
  tStudent: number;
  dfStudent: number;
  pStudent: number;
  tWelch: number;
  dfWelch: number;
  pWelch: number;
  cohensD: number;
  diff: number;
  ciLow: number;
  ciHigh: number;
  recommended: "Student's" | "Welch's";
  pValue: number;
  sig: boolean;
  higherName: string;
  lowerName: string;
  absDiff: number;
}

export interface TtestRun {
  id: number;
  label: string;
  progA: string;
  progB: string;
  hasAllSkills: boolean;
  radarMeansA: (number | null)[] | null;
  radarMeansB: (number | null)[] | null;
  stats: TtestColumnStat[];
  skippedColumns: string[];
}

export interface SummaryDistrict {
  name: string;
  studentCount: number;
  belowPct: number | null;
  belowSkill: string | null;
  strongSkill: { name: string; value: number } | null;
  weakSkill: { name: string; value: number } | null;
}

export interface MultiFileSummaryEntry {
  filename: string;
  tags: string[];
  schoolCount: number;
  studentCount: number;
  districts: SummaryDistrict[];
}

export interface SectionInsightData {
  stats: Array<{ label: string; value: string }>;
  tables: Array<{ headers: string[]; rows: string[][] }>;
  notes: string[];
}

export interface GeneratedInsight {
  text: string;
  segments: Array<{ text: string; unverified?: boolean }>;
  flaggedCount: number;
  generatedAt: string;
  model: string;
  title: string;
  category: 'descriptive' | 'diagnostic' | 'prescriptive';
}

export interface SectionRegistryItem {
  key: string;
  title: string;
  category: 'descriptive' | 'diagnostic' | 'prescriptive';
}

export const SECTION_REGISTRY: SectionRegistryItem[] = [
  { key: 'overview', title: 'Data overview', category: 'descriptive' },
  { key: 'overall', title: 'Overall performance', category: 'descriptive' },
  { key: 'skills', title: 'Skill strengths & weaknesses', category: 'descriptive' },
  { key: 'tier', title: 'Performance by tier', category: 'descriptive' },
  { key: 'mastery', title: 'Mastery Overview', category: 'descriptive' },
  { key: 'patterns', title: 'Learning patterns', category: 'diagnostic' },
  { key: 'clusters', title: 'Cluster analysis', category: 'diagnostic' },
  { key: 'support', title: 'Students needing support', category: 'prescriptive' },
  { key: 'schools', title: 'School-level performance', category: 'prescriptive' },
  { key: 'cdm', title: 'CDM Analysis results', category: 'diagnostic' },
  { key: 'compareq', title: 'Compare Q-matrices', category: 'diagnostic' },
  { key: 'ttest', title: 'T-test results', category: 'diagnostic' },
  { key: 'breakdown', title: 'Performance breakdowns', category: 'diagnostic' },
];
