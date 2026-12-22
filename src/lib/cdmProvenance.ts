import type {
  CdmBinarizeRule,
  CdmProvenance,
  CdmResult,
  FrameworkData,
  MatchedQuestion,
  ResolvedQMatrix,
  RoleColumns,
} from './types';

export type CdmValidityStatus = 'none' | 'current' | 'stale' | 'unavailable';

export type CdmMismatchDimension =
  | 'model'
  | 'dataset'
  | 'qMatrix'
  | 'cohort'
  | 'filter'
  | 'rule';

export interface CdmValidationResult {
  status: CdmValidityStatus;
  isValid: boolean;
  mismatches: CdmMismatchDimension[];
  summary: string;
  detail: string;
}

export interface CdmContextInput {
  rawRows: string[][] | null;
  rawHeader: string[];
  roleCols: RoleColumns;
  datasetLabel: string;
  framework: FrameworkData | null;
  resolvedQ: ResolvedQMatrix | null;
  qMatrixLabel: string;
  identifiedQuestions: MatchedQuestion[];
  students: string[][];
  filterSnapshot: string;
  rule: CdmBinarizeRule;
}

export interface CdmContextSignatures {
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
}

const MISMATCH_LABELS: Record<CdmMismatchDimension, string> = {
  model: 'model type',
  dataset: 'raw dataset or column mapping',
  qMatrix: 'Q-matrix or question mappings',
  cohort: 'student cohort or response values',
  filter: 'active filters',
  rule: 'binarization rule',
};

/**
 * Lightweight deterministic 32-bit FNV-1a incremental hasher with length tag.
 * Pure JS, zero dependencies, avoids JSON-allocating huge raw matrices.
 */
class FnvHasher {
  private h = 0x811c9dc5;
  private count = 0;

  update(text: string): void {
    const len = text.length;
    this.count += len;
    for (let i = 0; i < len; i++) {
      this.h ^= text.charCodeAt(i);
      this.h = Math.imul(this.h, 0x01000193);
    }
    // Delimiter byte prevents boundary collisions across fields
    this.h ^= 0x1f;
    this.h = Math.imul(this.h, 0x01000193);
    this.count += 1;
  }

  digest(): string {
    return `${(this.h >>> 0).toString(16).padStart(8, '0')}:${this.count}`;
  }
}

export function computeDatasetSignature(
  rawRows: string[][] | null,
  rawHeader: string[],
  roleCols: RoleColumns,
): string {
  const hasher = new FnvHasher();
  hasher.update('ds-v1');
  hasher.update(String(rawHeader.length));
  for (const h of rawHeader) hasher.update(h ?? '');

  // Role mappings are part of dataset identity: changing them alters meaning.
  const roleKeys = Object.keys(roleCols).sort() as Array<keyof RoleColumns>;
  hasher.update('roles');
  for (const k of roleKeys) {
    hasher.update(k);
    hasher.update(String(roleCols[k]));
  }

  const rows = rawRows ?? [];
  hasher.update('rows');
  hasher.update(String(rows.length));
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] ?? [];
    hasher.update(`#${row.length}`);
    for (let c = 0; c < row.length; c++) {
      hasher.update(String(row[c] ?? ''));
    }
  }
  return hasher.digest();
}

export function computeQMatrixSignature(
  framework: FrameworkData | null,
  resolvedQ: ResolvedQMatrix | null,
  identifiedQuestions: MatchedQuestion[],
): string {
  const hasher = new FnvHasher();
  hasher.update('qm-v1');
  hasher.update(resolvedQ ? 'resolved' : 'framework');

  if (resolvedQ) {
    hasher.update(String(resolvedQ.questionNames.length));
    for (let i = 0; i < resolvedQ.questionNames.length; i++) {
      hasher.update(resolvedQ.questionNames[i] ?? '');
      hasher.update((resolvedQ.vectors[i] ?? []).join(','));
    }
  } else if (framework) {
    hasher.update(String(framework.questionNames.length));
    for (let i = 0; i < framework.questionNames.length; i++) {
      hasher.update(framework.questionNames[i] ?? '');
      hasher.update((framework.vectors[i] ?? []).join(','));
    }
  } else {
    hasher.update('empty');
  }

  hasher.update('matched');
  hasher.update(String(identifiedQuestions.length));
  for (const q of identifiedQuestions) {
    hasher.update(q.name);
    hasher.update(String(q.colIndex));
    hasher.update(String(q.fwIdx));
    hasher.update(String(q.tier ?? ''));
    hasher.update(q.vector.join(','));
  }
  return hasher.digest();
}

export function computeCohortSignature(
  students: string[][],
  identifiedQuestions: MatchedQuestion[],
): string {
  const hasher = new FnvHasher();
  hasher.update('cohort-v1');
  hasher.update(String(students.length));
  hasher.update(String(identifiedQuestions.length));

  for (let i = 0; i < students.length; i++) {
    const row = students[i] ?? [];
    hasher.update(`r${row.length}`);
    for (let c = 0; c < row.length; c++) {
      hasher.update(String(row[c] ?? ''));
    }
    // Explicitly bind response observations used by CDM fitting
    for (let j = 0; j < identifiedQuestions.length; j++) {
      const col = identifiedQuestions[j].colIndex;
      hasher.update(String(row[col] ?? ''));
    }
  }
  return hasher.digest();
}

export function computeCdmContextSignatures(input: CdmContextInput): CdmContextSignatures {
  return {
    modelType: 'dina',
    datasetSignature: computeDatasetSignature(input.rawRows, input.rawHeader, input.roleCols),
    datasetLabel: input.datasetLabel,
    qMatrixSignature: computeQMatrixSignature(
      input.framework,
      input.resolvedQ,
      input.identifiedQuestions,
    ),
    qMatrixLabel: input.qMatrixLabel,
    cohortSignature: computeCohortSignature(input.students, input.identifiedQuestions),
    cohortSize: input.students.length,
    itemCount: input.identifiedQuestions.length,
    filterSnapshot: input.filterSnapshot,
    rule: input.rule,
  };
}

export function buildCdmProvenance(
  signatures: CdmContextSignatures,
  estimatedAt: string = new Date().toISOString(),
): CdmProvenance {
  return {
    schemaVersion: 1,
    modelType: signatures.modelType,
    datasetSignature: signatures.datasetSignature,
    datasetLabel: signatures.datasetLabel,
    qMatrixSignature: signatures.qMatrixSignature,
    qMatrixLabel: signatures.qMatrixLabel,
    cohortSignature: signatures.cohortSignature,
    cohortSize: signatures.cohortSize,
    itemCount: signatures.itemCount,
    filterSnapshot: signatures.filterSnapshot,
    rule: signatures.rule,
    estimatedAt,
    status: 'completed',
  };
}

function hasCompleteProvenance(p: CdmProvenance | undefined): p is CdmProvenance {
  if (!p) return false;
  return (
    p.schemaVersion === 1 &&
    typeof p.modelType === 'string' &&
    p.modelType.length > 0 &&
    typeof p.datasetSignature === 'string' &&
    p.datasetSignature.length > 0 &&
    typeof p.qMatrixSignature === 'string' &&
    p.qMatrixSignature.length > 0 &&
    typeof p.cohortSignature === 'string' &&
    p.cohortSignature.length > 0 &&
    typeof p.filterSnapshot === 'string' &&
    typeof p.rule === 'string' &&
    typeof p.estimatedAt === 'string' &&
    p.estimatedAt.length > 0 &&
    p.status === 'completed'
  );
}

export function validateCdmProvenance(
  result: CdmResult | null,
  current: CdmContextSignatures,
): CdmValidationResult {
  if (!result) {
    return {
      status: 'none',
      isValid: false,
      mismatches: [],
      summary: 'No CDM estimation performed',
      detail: 'Run DINA in CDM Model Studio to estimate item parameters and posterior mastery probabilities.',
    };
  }

  if (!hasCompleteProvenance(result.provenance)) {
    return {
      status: 'unavailable',
      isValid: false,
      mismatches: [],
      summary: 'CDM provenance unavailable',
      detail: 'This CDM result is missing provenance metadata and cannot be treated as current evidence. Re-run DINA in CDM Model Studio.',
    };
  }

  const p = result.provenance;
  const mismatches: CdmMismatchDimension[] = [];
  if (p.modelType !== current.modelType) mismatches.push('model');
  if (p.datasetSignature !== current.datasetSignature) mismatches.push('dataset');
  if (p.qMatrixSignature !== current.qMatrixSignature) mismatches.push('qMatrix');
  if (p.cohortSignature !== current.cohortSignature) mismatches.push('cohort');
  if (p.filterSnapshot !== current.filterSnapshot) mismatches.push('filter');
  if (p.rule !== current.rule) mismatches.push('rule');

  if (mismatches.length > 0) {
    const labels = mismatches.map((m) => MISMATCH_LABELS[m]).join(', ');
    return {
      status: 'stale',
      isValid: false,
      mismatches,
      summary: 'CDM result is stale',
      detail: `Changed since estimation: ${labels}. Re-run DINA in CDM Model Studio to refresh.`,
    };
  }

  return {
    status: 'current',
    isValid: true,
    mismatches: [],
    summary: 'CDM result is current',
    detail: `DINA fitted on ${p.cohortSize} students and ${p.itemCount} items (${p.rule}).`,
  };
}
