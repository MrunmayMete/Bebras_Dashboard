import { useMemo, useState } from 'react';
import { ArrowUpRight, Printer } from 'lucide-react';
import type { MultiFileSummaryEntry, TabId } from '../lib/types';
import type { RecommendationCategory, RecommendationItem } from '../lib/recommendations';
import { DataTable } from './DataTable';

interface RecommendationsTabProps {
  recommendations: RecommendationItem[];
  summaries: MultiFileSummaryEntry[];
  onNavigate: (tab: TabId, navKey: string) => void;
  onPrintRecommendations: (items: RecommendationItem[]) => void;
}

const CAT_LABELS: Record<RecommendationCategory, string> = {
  where: 'Where to focus',
  why: 'Why it happens',
  what: 'What to do',
};

export function RecommendationsTab({
  recommendations,
  summaries,
  onNavigate,
  onPrintRecommendations,
}: RecommendationsTabProps) {
  const [activeCat, setActiveCat] = useState<'all' | RecommendationCategory>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const visible = useMemo(() => {
    if (activeCat === 'all') return recommendations;
    return recommendations.filter((r) => r.category === activeCat);
  }, [recommendations, activeCat]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedItems = recommendations.filter((r) => selectedIds.has(r.id));

  const valenceClass = (v: RecommendationItem['valence']) =>
    v === 'negative'
      ? 'border-rust/30 bg-rust-soft/35'
      : v === 'positive'
        ? 'border-accent/30 bg-accent-soft/35'
        : v === 'mixed'
          ? 'border-amber/35 bg-amber-soft/35'
          : 'border-hairline bg-panel';

  const valenceText = (v: RecommendationItem['valence']) =>
    v === 'negative' ? 'text-rust' : v === 'positive' ? 'text-accent' : v === 'mixed' ? 'text-amber' : 'text-ink-soft';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Recommendations</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Filter findings below, select items, and print your action summary.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedItems.length > 0 && (
            <button
              type="button"
              onClick={() => onPrintRecommendations(selectedItems)}
              className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print selected ({selectedItems.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => onPrintRecommendations(visible)}
            disabled={visible.length === 0}
            className="inline-flex items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent disabled:opacity-45"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print view
          </button>
        </div>
      </div>

      {/* Multi-file "What is the data?" summary */}
      {summaries.length > 0 && (
        <section className="rounded border border-hairline bg-panel p-5">
          <h2 className="mb-3 font-serif text-lg font-medium text-ink">What is the data? (Multi-file summary)</h2>
          <DataTable
            compact
            headers={['Dataset', 'Tags', 'Schools', 'Students', 'Districts']}
            rows={summaries.map((s) => [
              s.filename,
              s.tags.join(', ') || '—',
              s.schoolCount,
              s.studentCount,
              s.districts.length,
            ])}
            filename="multi_file_summary.csv"
          />
          {summaries.some((s) => s.districts.length > 0) && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
                District spotlight across loaded datasets
              </h3>
              <DataTable
                compact
                headers={['Dataset', 'District', 'Students', 'Worst % Below Benchmark', 'Strongest Skill', 'Weakest Skill']}
                rows={summaries.flatMap((s) =>
                  s.districts.map((d) => [
                    s.tags.join(' / ') || s.filename,
                    d.name,
                    d.studentCount,
                    d.belowPct !== null ? `${d.belowPct.toFixed(1)}% (${d.belowSkill})` : '—',
                    d.strongSkill ? `${d.strongSkill.name} (${d.strongSkill.value.toFixed(1)}%)` : '—',
                    d.weakSkill ? `${d.weakSkill.name} (${d.weakSkill.value.toFixed(1)}%)` : '—',
                  ]),
                )}
                filename="district_spotlight.csv"
              />
            </div>
          )}
        </section>
      )}

      {/* Category tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-hairline">
        {(['all', 'where', 'why', 'what'] as const).map((cat) => {
          const count = cat === 'all' ? recommendations.length : recommendations.filter((r) => r.category === cat).length;
          const active = activeCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCat(cat)}
              className={`border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'border-accent text-accent' : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {cat === 'all' ? 'All findings' : CAT_LABELS[cat]} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded border border-hairline bg-panel p-8 text-center text-sm text-ink-soft">
          Upload raw scores and a Q-matrix on Data Upload to generate recommendations.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((rec) => {
            const checked = selectedIds.has(rec.id);
            return (
              <article
                key={rec.id}
                className={`rounded border p-4 transition-colors ${valenceClass(rec.valence)}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(rec.id)}
                      aria-label={`Select recommendation ${rec.num}`}
                      className="mt-1 accent-accent"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wider">
                        <span className="font-mono text-ink-soft">#{rec.num}</span>
                        <span aria-hidden="true" className="text-hairline">
                          ·
                        </span>
                        <span className={valenceText(rec.valence)}>{CAT_LABELS[rec.category]}</span>
                        <span aria-hidden="true" className="text-hairline">
                          ·
                        </span>
                        <span className="font-mono text-ink-soft">Priority {rec.severity}/100</span>
                      </div>
                      <h3 className="mt-1 font-serif text-lg font-medium text-ink">{rec.title}</h3>
                      <p className="mt-1 text-sm text-ink">{rec.summary}</p>
                      {rec.detail && (
                        <details className="mt-1.5 text-xs text-ink-soft">
                          <summary className="cursor-pointer font-medium text-accent hover:underline">
                            Show details
                          </summary>
                          <p className="mt-1 leading-relaxed">{rec.detail}</p>
                        </details>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(rec.navTab, rec.navKey)}
                      className="inline-flex items-center gap-1 rounded border border-hairline bg-panel px-2.5 py-1 text-xs font-medium text-ink hover:border-accent hover:text-accent"
                    >
                      View source
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintRecommendations([rec])}
                      aria-label={`Print recommendation ${rec.num}`}
                      className="rounded border border-hairline bg-panel p-1.5 text-ink-soft hover:border-accent hover:text-accent"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {rec.metrics && rec.metrics.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-4 border-t border-hairline/70 pt-2.5 text-xs">
                    {rec.metrics.map((m) => (
                      <div key={m.label}>
                        <span className="text-ink-soft">{m.label}: </span>
                        <span className="font-mono font-semibold text-ink">{m.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {rec.evidenceRows && (
                  <div className="mt-3">
                    <DataTable compact headers={rec.evidenceRows.headers} rows={rec.evidenceRows.rows} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
