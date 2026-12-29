import { useState } from 'react';
import { CHART_COLORS, SKILLS, type DendrogramNode } from '../lib/types';
import { quartiles } from '../lib/stats';

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export interface RadarSeries {
  label: string;
  values: (number | null)[];
  color: string;
  fillOpacity?: number;
}

export function RadarChartSvg({
  labels = [...SKILLS],
  series,
  size = 300,
}: {
  labels?: string[];
  series: RadarSeries[];
  size?: number;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.28;
  const n = labels.length;
  const levels = [25, 50, 75, 100];
  const padX = 56;
  const padY = 12;

  const shortLabel = (s: string) =>
    s
      .replace('Algorithmic Thinking', 'Algorithmic')
      .replace('Pattern Recognition', 'Pattern Rec.')
      .replace('Logical Reasoning', 'Logical Reas.')
      .replace('Decomposition', 'Decomp.');

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        viewBox={`${-padX} ${-padY} ${size + padX * 2} ${size + padY * 2}`}
        className="w-full max-w-[400px]"
        role="img"
        aria-label="Skill radar chart"
      >
        {levels.map((lv) => {
          const pts = labels
            .map((_, i) => {
              const p = polar(cx, cy, (r * lv) / 100, (360 * i) / n);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lv}
              points={pts}
              fill="none"
              stroke="var(--color-hairline)"
              strokeWidth={lv === 50 ? 1.2 : 0.8}
              strokeDasharray={lv === 50 ? '3 3' : undefined}
            />
          );
        })}
        {labels.map((lbl, i) => {
          const angle = (360 * i) / n;
          const end = polar(cx, cy, r, angle);
          const textPt = polar(cx, cy, r + 15, angle);
          const anchor = textPt.x < cx - 8 ? 'end' : textPt.x > cx + 8 ? 'start' : 'middle';
          return (
            <g key={lbl}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="var(--color-hairline)" strokeWidth={0.8} />
              <text
                x={textPt.x}
                y={textPt.y + 3}
                textAnchor={anchor}
                fontSize={10.5}
                fill="var(--color-ink-soft)"
                className="font-sans"
              >
                {shortLabel(lbl)}
              </text>
            </g>
          );
        })}
        {series.map((s) => {
          const pts = labels
            .map((_, i) => {
              const v = Math.max(0, Math.min(100, s.values[i] ?? 0));
              const p = polar(cx, cy, (r * v) / 100, (360 * i) / n);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <g key={s.label}>
              <polygon
                points={pts}
                fill={s.color}
                fillOpacity={s.fillOpacity ?? 0.16}
                stroke={s.color}
                strokeWidth={2}
              />
              {labels.map((_, i) => {
                const v = s.values[i];
                if (v === null || v === undefined) return null;
                const p = polar(cx, cy, (r * Math.max(0, Math.min(100, v))) / 100, (360 * i) / n);
                return (
                  <circle key={i} cx={p.x} cy={p.y} r={2.8} fill={s.color}>
                    <title>
                      {s.label} — {labels[i]}: {v.toFixed(1)}%
                    </title>
                  </circle>
                );
              })}
            </g>
          );
        })}
      </svg>
      {series.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-soft">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function PieChartSvg({
  slices,
  size = 200,
  ariaLabel = 'Breakdown pie chart',
}: {
  slices: Array<{ label: string; value: number; color?: string }>;
  size?: number;
  ariaLabel?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = slices.reduce((a, b) => a + b.value, 0);
  if (total <= 0) return <p className="text-xs text-ink-soft">No data to display.</p>;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;
  let cum = 0;

  const describeArc = (startAngle: number, endAngle: number) => {
    if (endAngle - startAngle >= 359.99) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
    }
    const start = polar(cx, cy, r, endAngle);
    const end = polar(cx, cy, r, startAngle);
    const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-[180px] w-[180px]" role="img" aria-label={ariaLabel}>
          {slices.map((s, idx) => {
            const pct = s.value / total;
            const startAngle = cum * 360;
            cum += pct;
            const endAngle = cum * 360;
            const color = s.color || CHART_COLORS[idx % CHART_COLORS.length];
            return (
              <path
                key={s.label}
                d={describeArc(startAngle, endAngle)}
                fill={color}
                stroke="#ffffff"
                strokeWidth={1.5}
                opacity={hovered === null || hovered === idx ? 1 : 0.65}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>
                  {s.label}: {s.value} ({(pct * 100).toFixed(1)}%)
                </title>
              </path>
            );
          })}
        </svg>
        {hovered !== null && slices[hovered] && (
          <div className="pointer-events-none mt-1 text-center text-xs font-medium text-ink">
            {slices[hovered].label}: {slices[hovered].value} ({((slices[hovered].value / total) * 100).toFixed(1)}%)
          </div>
        )}
      </div>
      <div className="max-h-[190px] space-y-1 overflow-y-auto text-xs">
        {slices.slice(0, 12).map((s, idx) => (
          <div
            key={s.label}
            className="flex items-center justify-between gap-3 rounded px-1.5 py-0.5 hover:bg-panel-subtle"
            onMouseEnter={() => setHovered(idx)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="flex items-center gap-1.5 text-ink">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: s.color || CHART_COLORS[idx % CHART_COLORS.length] }}
              />
              <span className="max-w-[140px] truncate">{s.label}</span>
            </span>
            <span className="font-mono tabular-nums text-ink-soft">
              {s.value} ({((s.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BulletChartSvg({
  rows,
  threshold,
}: {
  rows: Array<{ label: string; value: number; masteryPct: number }>;
  threshold: number;
}) {
  const rowH = 34;
  const h = rows.length * rowH + 30;
  const w = 560;
  const left = 150;
  const right = 88;
  const barW = w - left - right;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Skill mastery bullet chart">
      {rows.map((r, i) => {
        const y = i * rowH + 8;
        const valX = (Math.max(0, Math.min(100, r.value)) / 100) * barW;
        const thrX = (Math.max(0, Math.min(100, threshold)) / 100) * barW;
        return (
          <g key={r.label} transform={`translate(0, ${y})`}>
            <text x={left - 10} y={17} textAnchor="end" fontSize={11} fill="var(--color-ink)">
              {r.label}
            </text>
            <rect x={left} y={4} width={barW} height={18} rx={2} fill="#efede6" />
            <rect x={left} y={4} width={barW * 0.4} height={18} fill="#e5dfd1" opacity={0.55} />
            <rect
              x={left}
              y={8}
              width={valX}
              height={10}
              rx={1}
              fill={r.value >= threshold ? 'var(--color-accent)' : 'var(--color-rust)'}
            >
              <title>
                {r.label}: mean {r.value.toFixed(1)}%, {r.masteryPct.toFixed(1)}% mastered
              </title>
            </rect>
            <line x1={left + thrX} y1={2} x2={left + thrX} y2={24} stroke="var(--color-ink)" strokeWidth={2} />
            <text
              x={left + barW + 8}
              y={17}
              fontSize={11}
              fill="var(--color-ink-soft)"
              className="font-mono"
            >
              {r.value.toFixed(1)}% · {r.masteryPct.toFixed(0)}% M
            </text>
          </g>
        );
      })}
      <g transform={`translate(${left}, ${h - 14})`} fontSize={10} fill="var(--color-ink-soft)">
        {[0, 25, 50, 75, 100].map((tick) => (
          <text key={tick} x={(tick / 100) * barW} y={6} textAnchor="middle" className="font-mono">
            {tick}%
          </text>
        ))}
      </g>
    </svg>
  );
}

export function SimpleBarChartSvg({
  items,
  unit = '%',
  maxVal,
  color = 'var(--color-accent)',
  ariaLabel = 'Bar chart',
  highlightIndex,
}: {
  items: Array<{ label: string; value: number; color?: string }>;
  unit?: string;
  maxVal?: number;
  color?: string;
  ariaLabel?: string;
  highlightIndex?: number;
}) {
  if (items.length === 0) return <p className="text-xs text-ink-soft">No data to display.</p>;
  const max = maxVal ?? Math.max(...items.map((d) => Math.abs(d.value)), 1);
  const rowH = 26;
  const h = items.length * rowH + 14;
  const w = 540;
  const left = 165;
  const right = 60;
  const plotW = w - left - right;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={ariaLabel}>
      {items.map((d, i) => {
        const y = i * rowH + 6;
        const bw = (Math.max(0, d.value) / max) * plotW;
        const fill = d.color || (highlightIndex === i ? 'var(--color-amber)' : color);
        return (
          <g key={`${d.label}-${i}`} transform={`translate(0, ${y})`}>
            <text x={left - 8} y={15} textAnchor="end" fontSize={11} fill="var(--color-ink)">
              {d.label.length > 24 ? `${d.label.slice(0, 23)}…` : d.label}
            </text>
            <rect x={left} y={4} width={plotW} height={14} rx={2} fill="var(--color-panel-subtle)" />
            <rect x={left} y={4} width={bw} height={14} rx={2} fill={fill}>
              <title>
                {d.label}: {d.value.toFixed(1)}
                {unit}
              </title>
            </rect>
            <text x={left + plotW + 6} y={15} fontSize={11} fill="var(--color-ink-soft)" className="font-mono">
              {d.value.toFixed(1)}
              {unit}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function StackedBarChartSvg({
  items,
  ariaLabel = 'Stacked bar chart',
  belowLabel = 'Below benchmark',
  atOrAboveLabel = 'At or above',
}: {
  items: Array<{ label: string; below: number; atOrAbove: number }>;
  ariaLabel?: string;
  belowLabel?: string;
  atOrAboveLabel?: string;
}) {
  if (items.length === 0) return <p className="text-xs text-ink-soft">No data.</p>;
  const rowH = 26;
  const h = items.length * rowH + 28;
  const w = 540;
  const left = 155;
  const right = 68;
  const plotW = w - left - right;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={ariaLabel}>
      {items.map((d, i) => {
        const y = i * rowH + 4;
        const tot = d.below + d.atOrAbove || 1;
        const wBelow = (d.below / tot) * plotW;
        const wAbove = (d.atOrAbove / tot) * plotW;
        return (
          <g key={d.label} transform={`translate(0, ${y})`}>
            <text x={left - 8} y={15} textAnchor="end" fontSize={11} fill="var(--color-ink)">
              {d.label}
            </text>
            <rect x={left} y={4} width={wBelow} height={15} fill="var(--color-rust)">
              <title>
                {d.label} ({belowLabel.toLowerCase()}): {d.below} ({((d.below / tot) * 100).toFixed(1)}%)
              </title>
            </rect>
            <rect x={left + wBelow} y={4} width={wAbove} height={15} fill="var(--color-accent)">
              <title>
                {d.label} ({atOrAboveLabel.toLowerCase()}): {d.atOrAbove} ({((d.atOrAbove / tot) * 100).toFixed(1)}%)
              </title>
            </rect>
            <text x={left + plotW + 6} y={15} fontSize={11} fill="var(--color-ink-soft)" className="font-mono">
              {d.below + d.atOrAbove === 0 ? '—' : `${((d.below / tot) * 100).toFixed(0)}% low`}
            </text>
          </g>
        );
      })}
      <g transform={`translate(${left}, ${h - 10})`} fontSize={10} fill="var(--color-ink-soft)">
        <rect x={0} y={-8} width={9} height={9} fill="var(--color-rust)" />
        <text x={14} y={0}>
          {belowLabel}
        </text>
        <rect x={165} y={-8} width={9} height={9} fill="var(--color-accent)" />
        <text x={179} y={0}>
          {atOrAboveLabel}
        </text>
      </g>
    </svg>
  );
}

export function ScatterChartSvg({
  points,
  xLabel,
  yLabel,
  meanLineY,
  cutLowX,
  cutHighX,
}: {
  points: Array<{ label: string; x: number; y: number; highlight?: boolean }>;
  xLabel: string;
  yLabel: string;
  meanLineY?: number;
  cutLowX?: number;
  cutHighX?: number;
}) {
  if (points.length === 0) return <p className="text-xs text-ink-soft">No data points.</p>;
  const w = 520;
  const h = 250;
  const pad = { l: 48, r: 20, t: 18, b: 38 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.max(0, Math.min(...xs) - 5);
  const maxX = Math.min(100, Math.max(...xs) + 5);
  const minY = Math.max(0, Math.min(...ys) - 5);
  const maxY = Math.min(100, Math.max(...ys) + 5);

  const sx = (v: number) => pad.l + ((v - minX) / (maxX - minX || 1)) * (w - pad.l - pad.r);
  const sy = (v: number) => h - pad.b - ((v - minY) / (maxY - minY || 1)) * (h - pad.t - pad.b);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[560px]" role="img" aria-label="School performance scatter plot">
      <rect x={pad.l} y={pad.t} width={w - pad.l - pad.r} height={h - pad.t - pad.b} fill="var(--color-panel-subtle)" opacity={0.45} />
      {cutLowX !== undefined && cutHighX !== undefined && (
        <rect
          x={sx(cutLowX)}
          y={pad.t}
          width={Math.max(0, sx(cutHighX) - sx(cutLowX))}
          height={h - pad.t - pad.b}
          fill="var(--color-accent-soft)"
          opacity={0.7}
        />
      )}
      {meanLineY !== undefined && (
        <line
          x1={pad.l}
          x2={w - pad.r}
          y1={sy(meanLineY)}
          y2={sy(meanLineY)}
          stroke="var(--color-ink-soft)"
          strokeDasharray="4 3"
          strokeWidth={1}
        />
      )}
      {points.map((p, i) => (
        <g key={`${p.label}-${i}`}>
          <circle
            cx={sx(p.x)}
            cy={sy(p.y)}
            r={p.highlight ? 6 : 4.5}
            fill={p.highlight ? 'var(--color-accent)' : 'var(--color-slate-blue)'}
            stroke="#fff"
            strokeWidth={1.2}
          >
            <title>
              {p.label}: Total {p.x.toFixed(1)}%, Skill Avg {p.y.toFixed(1)}%
            </title>
          </circle>
        </g>
      ))}
      <text x={(pad.l + w - pad.r) / 2} y={h - 10} textAnchor="middle" fontSize={11} fill="var(--color-ink-soft)">
        {xLabel}
      </text>
      <text
        x={14}
        y={(pad.t + h - pad.b) / 2}
        textAnchor="middle"
        fontSize={11}
        fill="var(--color-ink-soft)"
        transform={`rotate(-90 14 ${(pad.t + h - pad.b) / 2})`}
      >
        {yLabel}
      </text>
    </svg>
  );
}

export function SlopeChartSvg({
  bands,
  selectedBand,
  onSelectBand,
}: {
  bands: Array<{ label: string; value: number | null; count: number }>;
  selectedBand: number | null;
  onSelectBand: (idx: number) => void;
}) {
  const w = 580;
  const h = 230;
  const pad = { l: 42, r: 24, t: 18, b: 40 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  const validPts = bands
    .map((b, i) => ({ b, i }))
    .filter((x): x is { b: { label: string; value: number; count: number }; i: number } => x.b.value !== null);

  const sx = (i: number) => pad.l + (i / Math.max(1, bands.length - 1)) * plotW;
  const sy = (v: number) => pad.t + plotH - (Math.max(0, Math.min(100, v)) / 100) * plotH;

  const polyline = validPts.map(({ b, i }) => `${sx(i).toFixed(1)},${sy(b.value).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Skill progression slope chart">
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={w - pad.r} y1={sy(tick)} y2={sy(tick)} stroke="var(--color-hairline)" strokeWidth={0.8} />
          <text x={pad.l - 6} y={sy(tick) + 3} textAnchor="end" fontSize={10} fill="var(--color-ink-soft)" className="font-mono">
            {tick}
          </text>
        </g>
      ))}
      {polyline && <polyline fill="none" stroke="var(--color-accent)" strokeWidth={2.2} points={polyline} />}
      {bands.map((b, i) => {
        if (b.value === null) return null;
        const active = selectedBand === i;
        return (
          <g key={b.label} className="cursor-pointer" onClick={() => onSelectBand(i)}>
            <circle
              cx={sx(i)}
              cy={sy(b.value)}
              r={active ? 7 : 5}
              fill={active ? 'var(--color-amber)' : 'var(--color-accent)'}
              stroke="#ffffff"
              strokeWidth={1.5}
            >
              <title>
                {b.label}: {b.value.toFixed(1)}% (n={b.count}) — click for skill breakdown
              </title>
            </circle>
            <text x={sx(i)} y={h - 14} textAnchor="middle" fontSize={9.5} fill="var(--color-ink-soft)" className="font-mono">
              {b.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function NetworkGraphSvg({
  nodes,
  edges,
  ariaLabel = 'Skill correlation network graph',
}: {
  nodes: string[];
  edges: Array<{ a: number; b: number; weight: number }>;
  ariaLabel?: string;
}) {
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const coords = nodes.map((_, i) => polar(cx, cy, r, (360 * i) / nodes.length));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[340px]" role="img" aria-label={ariaLabel}>
      {edges.map((e, i) => {
        const p1 = coords[e.a];
        const p2 = coords[e.b];
        if (!p1 || !p2) return null;
        const strong = Math.abs(e.weight);
        return (
          <line
            key={i}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={e.weight >= 0 ? 'var(--color-accent)' : 'var(--color-rust)'}
            strokeWidth={Math.max(1, strong * 4.5)}
            strokeOpacity={0.65}
          >
            <title>
              {nodes[e.a]} ↔ {nodes[e.b]}: r = {e.weight.toFixed(2)}
            </title>
          </line>
        );
      })}
      {nodes.map((nm, i) => {
        const p = coords[i];
        const labelPt = polar(cx, cy, r + 24, (360 * i) / nodes.length);
        const anchor = labelPt.x < cx - 8 ? 'end' : labelPt.x > cx + 8 ? 'start' : 'middle';
        const short = nm.length > 14 ? `${nm.slice(0, 12)}…` : nm;
        return (
          <g key={nm}>
            <circle cx={p.x} cy={p.y} r={8} fill="var(--color-panel)" stroke="var(--color-accent)" strokeWidth={2}>
              <title>{nm}</title>
            </circle>
            <text x={labelPt.x} y={labelPt.y + 3} textAnchor={anchor} fontSize={10} fill="var(--color-ink)">
              {short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function DendrogramSvg({
  root,
  selectedIds,
  onToggleNode,
}: {
  root: DendrogramNode | null;
  selectedIds: Set<string>;
  onToggleNode: (nodeId: string) => void;
}) {
  if (!root) return <p className="text-xs text-ink-soft">Not enough schools for clustering.</p>;

  const leaves: string[] = [];
  const collectLeaves = (n: DendrogramNode) => {
    if (n.type === 'leaf' && n.name) leaves.push(n.name);
    else {
      if (n.left) collectLeaves(n.left);
      if (n.right) collectLeaves(n.right);
    }
  };
  collectLeaves(root);

  const maxDist = Math.max(root.distance ?? 1, 1);
  const leafGap = 28;
  const h = Math.max(200, leaves.length * leafGap + 30);
  const w = 620;
  const left = 18;
  const right = 210;
  const treeW = w - left - right;

  const yMap = new Map<string, number>();
  leaves.forEach((nm, i) => yMap.set(nm, 20 + i * leafGap));

  const getY = (n: DendrogramNode): number => {
    if (n.type === 'leaf' && n.name) return yMap.get(n.name) ?? 0;
    const ly = n.left ? getY(n.left) : 0;
    const ry = n.right ? getY(n.right) : 0;
    return (ly + ry) / 2;
  };
  const getX = (n: DendrogramNode): number => {
    const d = n.distance ?? 0;
    return w - right - (d / maxDist) * treeW;
  };

  const elements: React.ReactNode[] = [];
  const draw = (n: DendrogramNode, idxKey: string) => {
    const x = getX(n);
    const y = getY(n);
    const isSel = selectedIds.has(n.id);
    if (n.type === 'merge' && n.left && n.right) {
      const lx = getX(n.left);
      const ly = getY(n.left);
      const rx = getX(n.right);
      const ry = getY(n.right);
      elements.push(
        <g key={idxKey}>
          <line x1={x} y1={ly} x2={x} y2={ry} stroke="var(--color-ink-soft)" strokeWidth={1.3} />
          <line x1={x} y1={ly} x2={lx} y2={ly} stroke="var(--color-ink-soft)" strokeWidth={1.3} />
          <line x1={x} y1={ry} x2={rx} y2={ry} stroke="var(--color-ink-soft)" strokeWidth={1.3} />
          <circle
            cx={x}
            cy={y}
            r={isSel ? 6.5 : 4.5}
            fill={isSel ? 'var(--color-amber)' : 'var(--color-accent)'}
            stroke="#fff"
            strokeWidth={1.3}
            className="cursor-pointer"
            onClick={() => onToggleNode(n.id)}
          >
            <title>
              Cluster of {n.count} school(s), {n.students} students · dist {(n.distance ?? 0).toFixed(2)} — click to select
            </title>
          </circle>
        </g>,
      );
      draw(n.left, `${idxKey}L`);
      draw(n.right, `${idxKey}R`);
    } else if (n.type === 'leaf' && n.name) {
      elements.push(
        <g key={idxKey}>
          <circle
            cx={w - right}
            cy={y}
            r={isSel ? 6 : 4}
            fill={isSel ? 'var(--color-amber)' : 'var(--color-slate-blue)'}
            className="cursor-pointer"
            onClick={() => onToggleNode(n.id)}
          >
            <title>
              {n.name} ({n.students} students) — click to isolate
            </title>
          </circle>
          <text x={w - right + 10} y={y + 4} fontSize={11} fill="var(--color-ink)">
            {n.name.length > 26 ? `${n.name.slice(0, 25)}…` : n.name}
          </text>
        </g>,
      );
    }
  };
  draw(root, 'R');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Hierarchical school clustering dendrogram">
      {elements}
    </svg>
  );
}

export function BoxPlotSvg({
  labelA,
  dataA,
  labelB,
  dataB,
  title,
}: {
  labelA: string;
  dataA: number[];
  labelB: string;
  dataB: number[];
  title: string;
}) {
  if (dataA.length === 0 || dataB.length === 0) return null;
  const qa = quartiles(dataA);
  const qb = quartiles(dataB);
  const minV = Math.min(qa.min, qb.min);
  const maxV = Math.max(qa.max, qb.max);
  const span = maxV - minV || 1;
  const w = 360;
  const h = 112;
  const padL = 100;
  const padR = 20;
  const sx = (v: number) => padL + ((v - minV) / span) * (w - padL - padR);

  const renderBox = (q: typeof qa, y: number, color: string, label: string) => (
    <g>
      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize={10.5} fill="var(--color-ink)">
        {label.length > 14 ? `${label.slice(0, 13)}…` : label}
      </text>
      <line x1={sx(q.min)} x2={sx(q.max)} y1={y} y2={y} stroke={color} strokeWidth={1.5} />
      <line x1={sx(q.min)} x2={sx(q.min)} y1={y - 6} y2={y + 6} stroke={color} strokeWidth={1.5} />
      <line x1={sx(q.max)} x2={sx(q.max)} y1={y - 6} y2={y + 6} stroke={color} strokeWidth={1.5} />
      <rect x={sx(q.q1)} y={y - 10} width={Math.max(2, sx(q.q3) - sx(q.q1))} height={20} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={1.5} />
      <line x1={sx(q.median)} x2={sx(q.median)} y1={y - 10} y2={y + 10} stroke={color} strokeWidth={2.5} />
      <title>
        {label} ({title}): min {q.min.toFixed(1)}, Q1 {q.q1.toFixed(1)}, med {q.median.toFixed(1)}, Q3 {q.q3.toFixed(1)}, max {q.max.toFixed(1)}
      </title>
    </g>
  );

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[400px]" role="img" aria-label={`Box plot for ${title}`}>
      {renderBox(qa, 32, 'var(--color-accent)', labelA)}
      {renderBox(qb, 70, 'var(--color-slate-blue)', labelB)}
      <text x={padL} y={102} fontSize={9.5} fill="var(--color-ink-soft)" className="font-mono">
        {minV.toFixed(1)}
      </text>
      <text x={w - padR} y={102} textAnchor="end" fontSize={9.5} fill="var(--color-ink-soft)" className="font-mono">
        {maxV.toFixed(1)}
      </text>
    </svg>
  );
}
