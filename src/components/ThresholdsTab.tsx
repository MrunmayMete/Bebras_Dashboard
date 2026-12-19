import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_THRESHOLDS,
  type CdmBinarizeRule,
  type SchoolClusterMetric,
  type ThresholdSettings,
} from '../lib/types';

interface ThresholdsTabProps {
  thresholds: ThresholdSettings;
  onUpdate: (patch: Partial<ThresholdSettings>) => void;
  onReset: () => void;
}

export function ThresholdsTab({ thresholds, onUpdate, onReset }: ThresholdsTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Thresholds</h1>
          <p className="mt-1 text-sm text-ink-soft">
            All analytical cutoffs in one place. Every setting stays synced with the Dashboard, CDM Analysis, and Recommendations tabs.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded border border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset defaults
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">1. Support benchmark</h2>
            <span className="font-mono text-sm font-semibold text-accent">{thresholds.benchmark}%</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Flags students needing support and colors school bars below this skill percentage. Separate from mastery threshold.
          </p>
          <input
            type="range"
            min={10}
            max={80}
            value={thresholds.benchmark}
            onChange={(e) => onUpdate({ benchmark: Number(e.target.value) })}
            className="mt-3 w-full accent-accent"
            aria-label="Support benchmark percentage"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-soft">
            <span>10%</span>
            <span>Default {DEFAULT_THRESHOLDS.benchmark}%</span>
            <span>80%</span>
          </div>
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">2. Mastery threshold</h2>
            <span className="font-mono text-sm font-semibold text-accent">{thresholds.masteryThreshold}%</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Cutoff used by the Mastery Overview bullet chart, skill breadth counts, Hamming clustering, and CDM M/N export labels.
          </p>
          <input
            type="range"
            min={20}
            max={90}
            value={thresholds.masteryThreshold}
            onChange={(e) => onUpdate({ masteryThreshold: Number(e.target.value) })}
            className="mt-3 w-full accent-accent"
            aria-label="Mastery threshold percentage"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-soft">
            <span>20%</span>
            <span>Default {DEFAULT_THRESHOLDS.masteryThreshold}%</span>
            <span>90%</span>
          </div>
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <h2 className="font-serif text-lg font-medium text-ink">3. School similarity clustering</h2>
          <p className="mt-1 text-xs text-ink-soft">
            Distance metric and cutoff used to group schools with similar 8-skill profiles in Auto mode.
          </p>
          <div className="mt-3 space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-ink">Distance metric</span>
              <select
                value={thresholds.schoolClusterMetric}
                onChange={(e) => onUpdate({ schoolClusterMetric: e.target.value as SchoolClusterMetric })}
                className="w-full rounded border border-hairline bg-canvas px-2.5 py-1.5 text-ink"
              >
                <option value="pct">Average absolute % difference</option>
                <option value="euclidean">Euclidean distance</option>
                <option value="hamming">Hamming distance (binary mastery)</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-ink-soft">Pct thr</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={thresholds.schoolClusterThreshold}
                  onChange={(e) => onUpdate({ schoolClusterThreshold: Number(e.target.value) || 12 })}
                  className="w-full rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-ink-soft">Euclidean</span>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={thresholds.schoolClusterEuclideanThreshold}
                  onChange={(e) => onUpdate({ schoolClusterEuclideanThreshold: Number(e.target.value) || 35 })}
                  className="w-full rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-ink-soft">Hamming</span>
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={thresholds.schoolClusterHammingThreshold}
                  onChange={(e) => onUpdate({ schoolClusterHammingThreshold: Number(e.target.value) || 2 })}
                  className="w-full rounded border border-hairline bg-canvas px-2 py-1 font-mono text-ink"
                />
              </label>
            </div>
          </div>
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">4. Skill correlation threshold</h2>
            <span className="font-mono text-sm font-semibold text-accent">
              r ≥ {thresholds.skillClusterThreshold.toFixed(2)}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Minimum Pearson |r| required to draw an edge between two skills in the Learning Patterns network graph.
          </p>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.05}
            value={thresholds.skillClusterThreshold}
            onChange={(e) => onUpdate({ skillClusterThreshold: Number(e.target.value) })}
            className="mt-3 w-full accent-accent"
            aria-label="Skill correlation threshold"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-soft">
            <span>0.10</span>
            <span>Default {DEFAULT_THRESHOLDS.skillClusterThreshold.toFixed(2)}</span>
            <span>0.95</span>
          </div>
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-ink">5. Outperformance margin</h2>
            <span className="font-mono text-sm font-semibold text-accent">{thresholds.outperformMargin} pts</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Points above the cohort average needed for a middle-third school to be flagged as a bright-spot case study.
          </p>
          <input
            type="range"
            min={2}
            max={30}
            value={thresholds.outperformMargin}
            onChange={(e) => onUpdate({ outperformMargin: Number(e.target.value) })}
            className="mt-3 w-full accent-accent"
            aria-label="Outperformance margin"
          />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <h2 className="font-serif text-lg font-medium text-ink">6. CDM binarization rule</h2>
          <p className="mt-1 text-xs text-ink-soft">
            Controls how raw Bebras item scores (+6/+9/+12, 0, -2/-4) convert into binary 0/1 responses for the DINA model.
          </p>
          <select
            value={thresholds.cdmBinarizeRule}
            onChange={(e) => onUpdate({ cdmBinarizeRule: e.target.value as CdmBinarizeRule })}
            className="mt-3 w-full rounded border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink"
          >
            <option value="auto">Auto — positive = 1, negative = 0, zero = missing</option>
            <option value="gt0">Score &gt; 0 is correct, else 0</option>
            <option value="eqmax">Exact maximum score is correct, else 0</option>
          </select>
        </section>
      </div>
    </div>
  );
}
