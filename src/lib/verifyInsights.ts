import type { SectionInsightData } from './types';

const NUMBER_TOKEN_RE = /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|-?\d+\.?\d*%?/g;

export function parseNumberToken(token: string): number {
  return parseFloat(token.replace(/,/g, '').replace('%', ''));
}

export function extractNumbersFromData(data: SectionInsightData): number[] {
  const nums: number[] = [];
  const grab = (s: string) => {
    const m = String(s).match(NUMBER_TOKEN_RE);
    if (m) {
      m.forEach((x) => {
        const v = parseNumberToken(x);
        if (!Number.isNaN(v)) nums.push(v);
      });
    }
  };
  data.stats.forEach((s) => grab(s.value));
  data.tables.forEach((t) => t.rows.forEach((row) => row.forEach((cell) => grab(cell))));
  return nums;
}

export function verifyNumbersInText(
  text: string,
  data: SectionInsightData,
): { segments: Array<{ text: string; unverified?: boolean }>; flaggedCount: number } {
  const dataNumbers = extractNumbersFromData(data);
  const segments: Array<{ text: string; unverified?: boolean }> = [];
  const re = new RegExp(NUMBER_TOKEN_RE.source, 'g');
  let lastIndex = 0;
  let flaggedCount = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    const num = parseNumberToken(token);
    if (!Number.isNaN(num)) {
      const tolerance = Math.max(0.5, Math.abs(num) * 0.02);
      const found = dataNumbers.some((dn) => Math.abs(dn - num) <= tolerance);
      if (found) {
        segments.push({ text: token });
      } else {
        segments.push({ text: token, unverified: true });
        flaggedCount++;
      }
    } else {
      segments.push({ text: token });
    }
    lastIndex = re.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return { segments, flaggedCount };
}
