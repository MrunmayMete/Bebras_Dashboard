import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_THRESHOLDS,
  type CdmBinarizeRule,
  type SchoolClusterMetric,
  type ThresholdSettings,
} from '../lib/types';
import { THRESHOLD_DEFINITIONS, type ThresholdDefinition } from '../lib/skillInsights';

interface ThresholdsTabProps {
  thresholds: ThresholdSettings;
  onUpdate: (patch: Partial<ThresholdSettings>) => void;
  onReset: () => void;
}

function ThresholdExplain({ def }: { def: ThresholdDefinition }) {
  return (
    <dl className="mt-4 space-y-1.5 border-t border-hairline pt-3 text-[11px] leading-relaxed text-ink-soft">
      <div className="flex gap-1.5">
        <dt className="shrink-0 font-semibold text-ink">Measures:</dt>
        <dd>{def.measures}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt className="shrink-0 font-semibold text-ink">Used in:</dt>
        <dd>{def.usedIn}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt className="shrink-0 font-semibold text-ink">Changing it:</dt>
        <dd>{def.changingEffect}</dd>
      </div>
    </dl>
  );
}

const DEF_BY_ID = Object.fromEntries(
  THRESHOLD_DEFINITIONS.map((d) => [d.id, d]),
) as Record<ThresholdDefinition['id'], ThresholdDefinition>;

export function ThresholdsTab({ thresholds, onUpdate, onReset }: ThresholdsTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Thresholds</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Each threshold serves a distinct purpose and is not interchangeable. Adjust cutoffs below to update every chart and report.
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

      <div className="rounded border border-hairline bg-panel px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-semibold text-ink">Key distinction:</span>{' '}
        <span className="font-medium text-ink">Mastery threshold ({thresholds.masteryThreshold}%)</span> classifies each individual student&apos;s skill score (or DINA posterior probability) as meeting or falling below mastery.{' '}
        <span className="font-medium text-ink">Support benchmark ({thresholds.benchmark}%)</span> is the cohort-level reference level used for overall performance comparisons and school/student support flagging.
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">1. Support benchmark</h2>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
                {DEF_BY_ID.benchmark.category}
              </div>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-accent">
              {thresholds.benchmark}%
            </span>
          </div>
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
          <ThresholdExplain def={DEF_BY_ID.benchmark} />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">2. Mastery threshold</h2>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
                {DEF_BY_ID.masteryThreshold.category}
              </div>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-accent">
              {thresholds.masteryThreshold}%
            </span>
          </div>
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
          <ThresholdExplain def={DEF_BY_ID.masteryThreshold} />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div>
            <h2 className="font-serif text-lg font-medium text-ink">3. School similarity clustering</h2>
            <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
              {DEF_BY_ID.schoolCluster.category}
            </div>
          </div>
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
          <ThresholdExplain def={DEF_BY_ID.schoolCluster} />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">4. Skill correlation threshold</h2>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
                {DEF_BY_ID.skillClusterThreshold.category}
              </div>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-accent">
              |r| ≥ {thresholds.skillClusterThreshold.toFixed(2)}
            </span>
          </div>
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
          <ThresholdExplain def={DEF_BY_ID.skillClusterThreshold} />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">5. Outperformance margin</h2>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
                {DEF_BY_ID.outperformMargin.category}
              </div>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-accent">
              +{thresholds.outperformMargin} pts
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={30}
            value={thresholds.outperformMargin}
            onChange={(e) => onUpdate({ outperformMargin: Number(e.target.value) })}
            className="mt-3 w-full accent-accent"
            aria-label="Outperformance margin"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-soft">
            <span>2 pts</span>
            <span>Default {DEFAULT_THRESHOLDS.outperformMargin} pts</span>
            <span>30 pts</span>
          </div>
          <ThresholdExplain def={DEF_BY_ID.outperformMargin} />
        </section>

        <section className="rounded border border-hairline bg-panel p-5">
          <div>
            <h2 className="font-serif text-lg font-medium text-ink">6. CDM binarization rule</h2>
            <div className="text-[11px] font-medium uppercase tracking-wider text-ink-soft">
              {DEF_BY_ID.cdmBinarizeRule.category}
            </div>
          </div>
          <select
            value={thresholds.cdmBinarizeRule}
            onChange={(e) => onUpdate({ cdmBinarizeRule: e.target.value as CdmBinarizeRule })}
            className="mt-3 w-full rounded border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink"
          >
            <option value="auto">Auto — positive = 1, negative = 0, zero = missing</option>
            <option value="gt0">Score &gt; 0 is correct, else 0</option>
            <option value="eqmax">Exact maximum score is correct, else 0</option>
          </select>
          <ThresholdExplain def={DEF_BY_ID.cdmBinarizeRule} />
        </section>
      </div>
    </div>
  );
}
