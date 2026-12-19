import { BEBRAS_TIER_POINTS, SKILLS } from '../lib/types';

export function AboutTab() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">About Dashboard</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Reference guide to the Bebras scoring pipeline, Q-matrix matching, DINA cognitive diagnosis, statistical tests, and recommendations.
        </p>
      </div>

      <section className="rounded border border-hairline bg-panel p-5 space-y-2 text-sm leading-relaxed text-ink">
        <h2 className="font-serif text-lg font-medium">Data pipeline (Stages 1–3)</h2>
        <p className="text-ink-soft">
          <strong>Stage 1 — Ingestion & Role Detection:</strong> Upload CSV or Excel files. Filenames containing “raw data” or “framework” are categorized automatically; Excel sheets and unrecognized files ask for confirmation. Duplicate student usernames keep the last recorded row, while blank and placeholder usernames (such as NA or 0) stay as separate entries so valid students are never dropped.
        </p>
        <p className="text-ink-soft">
          <strong>Stage 2 — Question Matching & Tiering:</strong> Question columns are located between the “Team Leader Standard” and “Team Rank” anchors (excluding all-blank columns) and matched to the Q-matrix framework using exact, word-boundary, and substring matching. Matched items are split evenly into Easy, Medium, and Hard thirds.
        </p>
        <p className="text-ink-soft">
          <strong>Stage 3 — DINA CDM & Q-matrix Comparison:</strong> Upload multiple Q-matrices to flag disputed skill tags and resolve them by majority vote or response-data residual minimization. The DINA EM model estimates item slip (s), guess (g), and marginal mastery probabilities across all 2⁸ = 256 latent skill profiles.
        </p>
      </section>

      <section className="rounded border border-hairline bg-panel p-5">
        <h2 className="font-serif text-lg font-medium text-ink">Official Bebras scoring scale</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Overall skill percentages and bonus-free total scores sum raw points and theoretical bounds across tiers first, then normalize once to a clamped 0–100% scale.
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

      <section className="rounded border border-hairline bg-panel p-5 space-y-2 text-xs leading-relaxed text-ink-soft">
        <h2 className="font-serif text-lg font-medium text-ink">Statistical methods & AI verification</h2>
        <p>
          <strong>T-test comparison:</strong> Runs both Student’s (equal variance) and Welch’s (unequal variance) independent two-sample t-tests, uses an F-test (p ≥ 0.05) to recommend the safer test, and reports Cohen’s d effect size with 95% Welch confidence intervals.
        </p>
        <p>
          <strong>Clustering:</strong> Groups schools hierarchically using average linkage across three selectable distance metrics (average absolute % difference, Euclidean, or binary Hamming mastery distance).
        </p>
        <p>
          <strong>AI summaries:</strong> Generated on the server using the Gemini API configured in your workspace environment, with client-side numeric verification that highlights any number not directly matched inside the section’s underlying data tables.
        </p>
      </section>
    </div>
  );
}
