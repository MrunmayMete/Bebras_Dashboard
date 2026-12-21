import { BEBRAS_TIER_POINTS, SKILLS } from '../lib/types';

export function AboutTab() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">About Dashboard</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Reference summary of how scores, skill maps, and statistics are calculated.
        </p>
      </div>

      <section className="rounded border border-hairline bg-panel p-5 space-y-2 text-sm text-ink">
        <h2 className="font-serif text-lg font-medium">Data pipeline</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-xs text-ink-soft">
          <li><strong>Stage 1 — Upload:</strong> Auto-detects raw and framework files; duplicate usernames keep the last row.</li>
          <li><strong>Stage 2 — Matching:</strong> Matches question columns to the Q-matrix and splits them into Easy, Medium, and Hard tiers.</li>
          <li><strong>Stage 3 — CDM & Compare:</strong> Resolves Q-matrix disputes and fits the DINA model across 2⁸ skill profiles.</li>
        </ul>
      </section>

      <section className="rounded border border-hairline bg-panel p-5">
        <h2 className="font-serif text-lg font-medium text-ink">Official Bebras scoring scale</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Bonus-free scores sum raw points across tiers and normalize to 0–100%.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-panel-subtle text-left">
                <th className="border border-hairline px-3 py-2 font-semibold text-ink">Tier</th>
                <th className="border border-hairline px-3 py-2 text-right font-semibold text-ink">Correct</th>
                <th className="border border-hairline px-3 py-2 text-right font-semibold text-ink">Skipped</th>
                <th className="border border-hairline px-3 py-2 text-right font-semibold text-ink">Wrong</th>
              </tr>
            </thead>
            <tbody>
              {(['Easy', 'Medium', 'Hard'] as const).map((tier) => (
                <tr key={tier}>
                  <td className="border border-hairline px-3 py-2 font-medium text-ink">{tier}</td>
                  <td className="border border-hairline px-3 py-2 text-right font-mono text-accent">
                    +{BEBRAS_TIER_POINTS[tier].correct}
                  </td>
                  <td className="border border-hairline px-3 py-2 text-right font-mono text-ink-soft">0</td>
                  <td className="border border-hairline px-3 py-2 text-right font-mono text-rust">
                    {BEBRAS_TIER_POINTS[tier].wrong}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded border border-hairline bg-panel p-5">
        <h2 className="font-serif text-lg font-medium text-ink">8 computational thinking skills</h2>
        <div className="mt-3 grid gap-2 text-xs text-ink-soft sm:grid-cols-2 lg:grid-cols-4">
          {SKILLS.map((skill, i) => (
            <div key={skill} className="rounded border border-hairline bg-canvas px-3 py-2">
              <span className="font-mono text-ink-soft">0{i + 1} · </span>
              <span className="font-medium text-ink">{skill}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded border border-hairline bg-panel p-5 space-y-2 text-xs text-ink-soft">
        <h2 className="font-serif text-lg font-medium text-ink">Statistical methods</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong>T-tests:</strong> Student’s and Welch’s tests with F-test selection, Cohen’s d, and 95% CIs.</li>
          <li><strong>Clustering:</strong> Average-linkage school grouping by % difference, Euclidean, or Hamming distance.</li>
          <li><strong>AI summaries:</strong> Generated server-side with automatic numeric matching against section tables.</li>
        </ul>
      </section>
    </div>
  );
}
