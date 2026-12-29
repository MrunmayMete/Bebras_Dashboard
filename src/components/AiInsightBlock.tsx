import { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import type { GeneratedInsight, SectionInsightData } from '../lib/types';
import { verifyNumbersInText } from '../lib/verifyInsights';

interface AiInsightBlockProps {
  sectionKey: string;
  sectionTitle: string;
  category: 'descriptive' | 'diagnostic' | 'prescriptive';
  insight: GeneratedInsight | undefined;
  onSaveInsight: (sectionKey: string, insight: GeneratedInsight) => void;
  getData: () => SectionInsightData;
  disabled?: boolean;
  disabledReason?: string;
  historicalWarning?: string;
}

function resolveInsightsEndpoint(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return '/api/insights';
  try {
    const parsed = new URL(raw);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
      return `${raw}/api/insights`;
    }
  } catch {
    // Fall back to relative endpoint if env value is invalid.
  }
  return '/api/insights';
}

const INSIGHTS_ENDPOINT = resolveInsightsEndpoint();

export function AiInsightBlock({
  sectionKey,
  sectionTitle,
  category,
  insight,
  onSaveInsight,
  getData,
  disabled = false,
  disabledReason,
  historicalWarning,
}: AiInsightBlockProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (disabled) return;
    setLoading(true);
    setError(null);
    try {
      const data = getData();
      const resp = await fetch(INSIGHTS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionKey, data }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError(
          'AI insights require a running backend server. If viewing this site on GitHub Pages, deploy server.ts separately and configure VITE_API_BASE_URL.',
        );
        return;
      }
      const json = (await resp.json()) as { text?: string; model?: string; error?: string };
      if (!resp.ok || !json.text) {
        setError(json.error || `Could not generate insights (HTTP ${resp.status}).`);
        return;
      }
      const verified = verifyNumbersInText(json.text, data);
      onSaveInsight(sectionKey, {
        text: json.text,
        segments: verified.segments,
        flaggedCount: verified.flaggedCount,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: json.model || 'gemini-helium',
        title: sectionTitle,
        category,
      });
    } catch {
      setError('Unable to reach the server insights endpoint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 rounded border border-hairline bg-panel-subtle/60 p-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="font-medium text-ink">AI summary</span>
          {insight && (
            <>
              <span aria-hidden="true">·</span>
              <span>Updated {insight.generatedAt}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || disabled}
          title={disabled ? disabledReason : undefined}
          className="inline-flex items-center gap-1.5 rounded border border-accent bg-panel px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {loading ? 'Generating…' : insight ? 'Regenerate insights' : 'Generate insights'}
        </button>
      </div>

      {disabled && disabledReason && (
        <div className="mt-2 flex items-start gap-2 rounded border border-amber/40 bg-amber-soft/30 p-2.5 text-xs text-ink">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />
          <span>{disabledReason}</span>
        </div>
      )}

      {error && (
        <div className="mt-2 flex items-start gap-2 rounded border border-rust/30 bg-rust-soft p-2.5 text-xs text-rust">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {insight && !error && (
        <div className="mt-2.5 space-y-2 border-t border-hairline pt-2.5 text-[13px] leading-relaxed text-ink">
          {historicalWarning && (
            <p className="text-xs font-medium text-amber">{historicalWarning}</p>
          )}
          <p className="whitespace-pre-wrap">
            {insight.segments.map((seg, i) =>
              seg.unverified ? (
                <mark
                  key={i}
                  title="Number not directly matched in section data"
                  className="rounded bg-amber-soft px-1 text-amber underline decoration-amber/60 decoration-dotted"
                >
                  {seg.text}
                </mark>
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )}
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
            {insight.flaggedCount === 0 ? (
              <>
                <CheckCircle2 className="h-3 w-3 text-accent" aria-hidden="true" />
                <span>All figures matched section tables</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-3 w-3 text-amber" aria-hidden="true" />
                <span>
                  {insight.flaggedCount} highlighted figure{insight.flaggedCount > 1 ? 's' : ''} did not directly match the underlying numbers
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
