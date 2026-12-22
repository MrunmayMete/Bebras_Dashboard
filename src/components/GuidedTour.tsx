import { X } from 'lucide-react';
import type { WorkspaceTabId } from '../lib/types';

interface TourStep {
  title: string;
  body: string;
  tab: WorkspaceTabId;
}

const STEPS: TourStep[] = [
  {
    title: '1. Upload datasets or load sample data',
    body: 'Drop raw Bebras CSV/Excel exports and Q-matrix framework files in Data Upload, or click "Load sample data" to explore right away.',
    tab: 'upload',
  },
  {
    title: '2. Explore Learner Mastery',
    body: 'Use the Learner Mastery group to move from Cohort Overview to Per-Student, Per-School, Per-Category, and Demographic views.',
    tab: 'cohort',
  },
  {
    title: '3. Audit Test Quality & Item Diagnostics',
    body: 'Use Test Quality to inspect Test Blueprint coverage, Skill Correlations, and independent Item Quality metrics.',
    tab: 'items',
  },
  {
    title: '4. Fit CDM & resolve Q-matrices',
    body: 'Open CDM Model Studio to fit the DINA model and resolve Q-matrix disagreements. Its posterior estimates feed Learner Mastery views.',
    tab: 'cdm',
  },
  {
    title: '5. Compare groups & review actions',
    body: 'Run independent t-tests in Group Comparisons, then review prioritized actions in Recommendations.',
    tab: 'recommendations',
  },
];

interface GuidedTourProps {
  open: boolean;
  stepIdx: number;
  onStepChange: (idx: number) => void;
  onClose: () => void;
  onNavigateTab: (tab: WorkspaceTabId) => void;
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
