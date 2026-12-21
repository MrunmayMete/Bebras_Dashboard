import Papa from 'papaparse';

export interface ParsedSheetResult {
  label: string;
  rows: string[][];
}

function cleanGrid(raw: unknown[][]): string[][] {
  return raw
    .map((r) => (Array.isArray(r) ? r.map((c) => (c === null || c === undefined ? '' : String(c))) : []))
    .filter((r) => r.some((c) => c.trim() !== ''));
}

export async function parseUploadedFile(file: File): Promise<{ kind: 'csv' | 'xlsx'; sheets: ParsedSheetResult[] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheets: ParsedSheetResult[] = wb.SheetNames.map((sheetName) => {
      const ws = wb.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      return {
        label: `${file.name} › ${sheetName}`,
        rows: cleanGrid(aoa),
      };
    }).filter((s) => s.rows.length > 0);
    return { kind: 'xlsx', sheets };
  }

  const text = await file.text();
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: true,
  });
  return {
    kind: 'csv',
    sheets: [{ label: file.name, rows: cleanGrid(parsed.data as unknown[][]) }],
  };
}

export function serializeRowsToCsv(rows: string[][]): string {
  return Papa.unparse(rows);
}
