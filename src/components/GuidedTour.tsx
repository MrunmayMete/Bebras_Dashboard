import { X } from 'lucide-react';
import type { TabId } from '../lib/types';

interface TourStep {
  title: string;
  body: string;
  tab: TabId;
}

const STEPS: TourStep[] = [
  {
    title: '1. Upload datasets or try sample data',
    body: 'Drop raw Bebras CSV/Excel exports and Q-matrix framework files in Data Upload. You can also click "Load sample data" to explore every chart immediately.',
    tab: 'upload',
  },
  {
    title: '2. Explore descriptive, diagnostic & prescriptive sections',
    body: 'Sections 00–08 organize performance from high-level overviews to school heatmaps, dendrogram clustering, and students needing support.',
    tab: 'dashboard',
  },
  {
    title: '3. Audit parsing & override columns',
    body: 'Open Processing Log to inspect deduplicated usernames, placeholder handling, and override any automatic column or question match.',
    tab: 'log',
  },
  {
    title: '4. Compare Q-matrices & run DINA CDM',
    body: 'Use CDM Analysis to resolve Q-matrix disagreements and estimate probabilistic skill mastery. Once fit, switch the whole dashboard to CDM mastery from the right filter panel.',
    tab: 'cdm',
  },
  {
    title: '5. Compare groups & review recommendations',
    body: 'Run multi-tab independent t-tests between raw datasets, then check Recommendations for prioritized, evidence-backed actions you can print to PDF.',
    tab: 'recommendations',
  },
];

interface GuidedTourProps {
  open: boolean;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  onClose: () => void;
  onNavigateTab: (tab: TabId) => void;
}

export function GuidedTour({ open, stepIdx, onStepChange, onClose, onNavigateTab }: GuidedTourProps) {
  if (!open) return null;
  const step = STEPS[stepIdx] ?? STEPS[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  const go = (next: number) => {
    onStepChange(next);
    onNavigateTab(STEPS[next].tab);
  };

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 w-[340px] max-w-[calc(100vw-2.5rem)] rounded border border-accent/40 bg-panel p-4 shadow-lg"
      role="dialog"
      aria-label="Guided tour"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-accent">
          Tour · Step {stepIdx + 1} of {STEPS.length}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close guided tour"
          className="rounded p-0.5 text-ink-soft hover:bg-panel-subtle hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <h3 className="mt-1.5 font-serif text-base font-medium text-ink">{step.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{step.body}</p>
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => go(stepIdx - 1)}
          className="rounded border border-hairline px-2.5 py-1 text-xs font-medium text-ink hover:border-accent disabled:opacity-40"
        >
          Back
        </button>
        <div className="flex gap-1">
          {STEPS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to step ${i + 1}`}
              onClick={() => go(i)}
              className={`h-1.5 w-4 rounded-sm ${i === stepIdx ? 'bg-accent' : 'bg-hairline'}`}
            />
          ))}
        </div>
        {isLast ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-accent px-3 py-1 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            Finish
          </button>
        ) : (
          <button
            type="button"
            onClick={() => go(stepIdx + 1)}
            className="rounded bg-accent px-3 py-1 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            Next
          </button>
        )}
      </div>
    </div>
  );
}
