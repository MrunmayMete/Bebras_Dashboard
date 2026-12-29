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

export interface CdmExportPreparation<TRow> {
  allowed: boolean;
  reason: string;
  rows: TRow[];
}

const SUPPORTED_CDM_MODELS: ReadonlySet<string> = new Set(['dina']);
const SUPPORTED_BINARIZE_RULES: ReadonlySet<string> = new Set(['auto', 'gt0', 'eqmax']);
const SHA256_SIGNATURE_RE = /^sha256:[0-9a-f]{64}$/;

const MISMATCH_LABELS: Record<CdmMismatchDimension, string> = {
  model: 'model type',
  dataset: 'raw dataset or column mapping',
  qMatrix: 'Q-matrix or question mappings',
  cohort: 'student cohort or response values',
  filter: 'active filters',
  rule: 'binarization rule',
};

// FIPS 180-4 SHA-256 initial hash values & round constants (zero dependencies, sync in Node & browser).
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const UTF8_ENCODER = new TextEncoder();

class Sha256Hasher {
  private h0 = 0x6a09e667;
  private h1 = 0xbb67ae85;
  private h2 = 0x3c6ef372;
  private h3 = 0xa54ff53a;
  private h4 = 0x510e527f;
  private h5 = 0x9b05688c;
  private h6 = 0x1f83d9ab;
  private h7 = 0x5be0cd19;

  private readonly block = new Uint8Array(64);
  private readonly view = new DataView(this.block.buffer);
  private readonly w = new Uint32Array(64);
  private blockLen = 0;
  private totalBytes = 0;

  private compress(): void {
    const w = this.w;
    const view = this.view;
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = this.h0;
    let b = this.h1;
    let c = this.h2;
    let d = this.h3;
    let e = this.h4;
    let f = this.h5;
    let g = this.h6;
    let h = this.h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    this.h0 = (this.h0 + a) >>> 0;
    this.h1 = (this.h1 + b) >>> 0;
    this.h2 = (this.h2 + c) >>> 0;
    this.h3 = (this.h3 + d) >>> 0;
    this.h4 = (this.h4 + e) >>> 0;
    this.h5 = (this.h5 + f) >>> 0;
    this.h6 = (this.h6 + g) >>> 0;
    this.h7 = (this.h7 + h) >>> 0;
  }

  updateBytes(bytes: Uint8Array): void {
    let offset = 0;
    this.totalBytes += bytes.length;
    while (offset < bytes.length) {
      const take = Math.min(64 - this.blockLen, bytes.length - offset);
      this.block.set(bytes.subarray(offset, offset + take), this.blockLen);
      this.blockLen += take;
      offset += take;
      if (this.blockLen === 64) {
        this.compress();
        this.blockLen = 0;
      }
    }
  }

  /** Length-prefixed UTF-8 field encoding eliminates boundary collisions between fields. */
  updateField(text: string): void {
    const bytes = UTF8_ENCODER.encode(text);
    const lenPrefix = UTF8_ENCODER.encode(`${bytes.length}:`);
    this.updateBytes(lenPrefix);
    this.updateBytes(bytes);
    this.updateBytes(FIELD_SEP);
  }

  digestHex(): string {
    const totalBits = this.totalBytes * 8;
    const highBits = Math.floor(totalBits / 0x100000000);
    const lowBits = totalBits >>> 0;

    this.block[this.blockLen++] = 0x80;
    if (this.blockLen > 56) {
      this.block.fill(0, this.blockLen, 64);
      this.compress();
      this.blockLen = 0;
    }
    this.block.fill(0, this.blockLen, 56);
    this.view.setUint32(56, highBits, false);
    this.view.setUint32(60, lowBits, false);
    this.compress();

    const words = [this.h0, this.h1, this.h2, this.h3, this.h4, this.h5, this.h6, this.h7];
    return words.map((n) => n.toString(16).padStart(8, '0')).join('');
  }
}

const FIELD_SEP = new Uint8Array([0x1f]);

export function sha256Hex(text: string): string {
  const hasher = new Sha256Hasher();
  hasher.updateBytes(UTF8_ENCODER.encode(text));
  return hasher.digestHex();
}

export function computeDatasetSignature(
  rawRows: string[][] | null,
  rawHeader: string[],
  roleCols: RoleColumns,
): string {
  const hasher = new Sha256Hasher();
  hasher.updateField('ds-v2');
  hasher.updateField(String(rawHeader.length));
  for (const h of rawHeader) hasher.updateField(String(h ?? ''));

  // Role mappings are part of dataset identity: changing them alters column meaning.
  const roleKeys = Object.keys(roleCols).sort() as Array<keyof RoleColumns>;
  hasher.updateField('roles');
  for (const k of roleKeys) {
    hasher.updateField(k);
    hasher.updateField(String(roleCols[k]));
  }

  const rows = rawRows ?? [];
  hasher.updateField('rows');
  hasher.updateField(String(rows.length));
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] ?? [];
    hasher.updateField(`#${row.length}`);
    for (let c = 0; c < row.length; c++) {
      hasher.updateField(String(row[c] ?? ''));
    }
  }
  return `sha256:${hasher.digestHex()}`;
}

export function computeQMatrixSignature(
  framework: FrameworkData | null,
  resolvedQ: ResolvedQMatrix | null,
  identifiedQuestions: MatchedQuestion[],
): string {
  const hasher = new Sha256Hasher();
  hasher.updateField('qm-v2');
  hasher.updateField(resolvedQ ? 'resolved' : 'framework');

  if (resolvedQ) {
    hasher.updateField(String(resolvedQ.questionNames.length));
    for (let i = 0; i < resolvedQ.questionNames.length; i++) {
      hasher.updateField(resolvedQ.questionNames[i] ?? '');
      hasher.updateField((resolvedQ.vectors[i] ?? []).join(','));
    }
  } else if (framework) {
    hasher.updateField(String(framework.questionNames.length));
    for (let i = 0; i < framework.questionNames.length; i++) {
      hasher.updateField(framework.questionNames[i] ?? '');
      hasher.updateField((framework.vectors[i] ?? []).join(','));
    }
  } else {
    hasher.updateField('empty');
  }

  hasher.updateField('matched');
  hasher.updateField(String(identifiedQuestions.length));
  for (const q of identifiedQuestions) {
    hasher.updateField(q.name);
    hasher.updateField(String(q.colIndex));
    hasher.updateField(String(q.fwIdx));
    hasher.updateField(String(q.tier ?? ''));
    hasher.updateField(q.vector.join(','));
  }
  return `sha256:${hasher.digestHex()}`;
}

export function computeCohortSignature(
  students: string[][],
  identifiedQuestions: MatchedQuestion[],
): string {
  const hasher = new Sha256Hasher();
  hasher.updateField('cohort-v2');
  hasher.updateField(String(students.length));
  hasher.updateField(String(identifiedQuestions.length));

  for (let i = 0; i < students.length; i++) {
    const row = students[i] ?? [];
    hasher.updateField(`r${row.length}`);
    for (let c = 0; c < row.length; c++) {
      hasher.updateField(String(row[c] ?? ''));
    }
    // Explicitly bind response observations used by CDM fitting
    for (let j = 0; j < identifiedQuestions.length; j++) {
      const col = identifiedQuestions[j].colIndex;
      hasher.updateField(String(row[col] ?? ''));
    }
  }
  return `sha256:${hasher.digestHex()}`;
}

export function assembleCdmContextSignatures(input: {
  datasetSignature: string;
  datasetLabel: string;
  qMatrixSignature: string;
  qMatrixLabel: string;
  cohortSignature: string;
  cohortSize: number;
  itemCount: number;
  filterSnapshot: string;
  rule: CdmBinarizeRule;
}): CdmContextSignatures {
  return {
    modelType: 'dina',
    ...input,
  };
}

export function computeCdmContextSignatures(input: CdmContextInput): CdmContextSignatures {
  return assembleCdmContextSignatures({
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
  });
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

function isValidSignatureString(value: unknown): value is string {
  return typeof value === 'string' && SHA256_SIGNATURE_RE.test(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function hasCompleteProvenance(p: unknown): p is CdmProvenance {
  if (typeof p !== 'object' || p === null) return false;
  const rec = p as Record<string, unknown>;
  return (
    rec.schemaVersion === 1 &&
    typeof rec.modelType === 'string' &&
    SUPPORTED_CDM_MODELS.has(rec.modelType) &&
    typeof rec.rule === 'string' &&
    SUPPORTED_BINARIZE_RULES.has(rec.rule) &&
    rec.status === 'completed' &&
    isValidSignatureString(rec.datasetSignature) &&
    isValidSignatureString(rec.qMatrixSignature) &&
    isValidSignatureString(rec.cohortSignature) &&
    typeof rec.datasetLabel === 'string' &&
    typeof rec.qMatrixLabel === 'string' &&
    typeof rec.filterSnapshot === 'string' &&
    isPositiveInteger(rec.cohortSize) &&
    isPositiveInteger(rec.itemCount) &&
    typeof rec.estimatedAt === 'string' &&
    rec.estimatedAt.trim().length > 0 &&
    Number.isFinite(Date.parse(rec.estimatedAt))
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
      detail: 'This CDM result has missing, legacy, or malformed provenance metadata and cannot be treated as current evidence. Re-run DINA in CDM Model Studio.',
    };
  }

  const p = result.provenance;
  if (
    result.rule !== p.rule ||
    result.filterSnapshot !== p.filterSnapshot ||
    result.studentsUsed.length !== p.cohortSize ||
    result.itemsUsed.length !== p.itemCount
  ) {
    return {
      status: 'unavailable',
      isValid: false,
      mismatches: [],
      summary: 'CDM provenance inconsistent',
      detail: 'Saved CDM result counts or settings do not match its provenance record. Re-run DINA in CDM Model Studio.',
    };
  }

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

export function canUseCdmAsCurrentEvidence(validation: CdmValidationResult): boolean {
  return validation.isValid && validation.status === 'current';
}

export function canGenerateCdmInsight(
  result: CdmResult | null,
  validation: CdmValidationResult,
): boolean {
  return result !== null && canUseCdmAsCurrentEvidence(validation);
}

export function buildCdmExportMetadata(
  validation: CdmValidationResult,
  provenance?: CdmProvenance,
): Record<string, string> {
  const base: Record<string, string> = {
    CDM_Validity_Status: validation.status,
  };
  if (canUseCdmAsCurrentEvidence(validation) && provenance) {
    base.CDM_Model = provenance.modelType;
    base.CDM_Dataset = provenance.datasetLabel;
    base.CDM_QMatrix = provenance.qMatrixLabel;
    base.CDM_Rule = provenance.rule;
    base.CDM_EstimatedAt = provenance.estimatedAt;
    base.CDM_CohortSize = String(provenance.cohortSize);
    base.CDM_ItemCount = String(provenance.itemCount);
    base.CDM_FilterSnapshot = provenance.filterSnapshot;
    base.CDM_DatasetSignature = provenance.datasetSignature;
    base.CDM_QMatrixSignature = provenance.qMatrixSignature;
    base.CDM_CohortSignature = provenance.cohortSignature;
  }
  return base;
}

export function appendExportMetadata(
  rows: (string | number | null | undefined)[][],
  metadata: Record<string, string>,
): (string | number | null | undefined)[][] {
  const entries = Object.entries(metadata);
  if (rows.length === 0 || entries.length === 0) return rows;
  const metaHeaders = entries.map(([k]) => k);
  const metaValues = entries.map(([, v]) => v);
  return rows.map((row, idx) => (idx === 0 ? [...row, ...metaHeaders] : [...row, ...metaValues]));
}

export function prepareCdmStudentExport(
  result: CdmResult | null,
  validation: CdmValidationResult,
  buildBaseRows: (r: CdmResult) => (string | number)[][],
): CdmExportPreparation<(string | number | null | undefined)[]> {
  if (!result) {
    return {
      allowed: false,
      reason: 'Run DINA in CDM Model Studio before exporting student mastery estimates.',
      rows: [],
    };
  }
  if (!canUseCdmAsCurrentEvidence(validation)) {
    return {
      allowed: false,
      reason: `${validation.summary}. Export is blocked until DINA is re-run against the current inputs.`,
      rows: [],
    };
  }
  const baseRows = buildBaseRows(result);
  const meta = buildCdmExportMetadata(validation, result.provenance);
  return {
    allowed: true,
    reason: '',
    rows: appendExportMetadata(baseRows, meta),
  };
}
