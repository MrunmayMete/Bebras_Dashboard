import { SKILLS, type DendrogramNode, type TtestColumnStat } from './types';

export function mean(arr: number[]): number | null {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

export function median(arr: number[]): number | null {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function mode(arr: number[]): number | null {
  if (!arr.length) return null;
  const counts: Record<number, number> = {};
  arr.forEach((v) => {
    const r = Math.round(v);
    counts[r] = (counts[r] || 0) + 1;
  });
  let best: number | null = null;
  let bestCount = 0;
  Object.entries(counts).forEach(([k, v]) => {
    if (v > bestCount) {
      bestCount = v;
      best = parseFloat(k);
    }
  });
  return best;
}

export function variance(arr: number[]): number {
  const m = mean(arr);
  if (m === null || arr.length < 2) return 0;
  return arr.reduce((s, v) => s + (v - m) * (v - m), 0) / (arr.length - 1);
}

export function stdDev(arr: number[]): number {
  return Math.sqrt(variance(arr));
}

export function percentile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function quartiles(arr: number[]): { min: number; q1: number; median: number; q3: number; max: number } {
  const sorted = [...arr].sort((a, b) => a - b);
  return {
    min: sorted[0],
    q1: percentile(sorted, 0.25),
    median: percentile(sorted, 0.5),
    q3: percentile(sorted, 0.75),
    max: sorted[sorted.length - 1],
  };
}

export function pearson(x: number[], y: number[]): number | null {
  const n = x.length;
  if (n < 2 || y.length !== n) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? null : num / denom;
}

export function gammln(x: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

export function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200;
  const EPS = 3e-9;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

export function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(gammln(a + b) - gammln(a) - gammln(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function tTestPValue(t: number, df: number): number {
  const x = df / (df + t * t);
  return betai(df / 2, 0.5, x);
}

export function fTestPValue(F: number, df1: number, df2: number): number {
  const x = df2 / (df2 + df1 * F);
  const oneTail = betai(df2 / 2, df1 / 2, x);
  return Math.min(1, 2 * oneTail);
}

export function tCritical(df: number, alpha = 0.05): number {
  let lo = 0;
  let hi = 50;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const p = tTestPValue(mid, df);
    if (p > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function cohensD(m1: number, m2: number, pooledSD: number): number {
  if (pooledSD === 0) return 0;
  return (m1 - m2) / pooledSD;
}

export function dLabel(d: number): string {
  const ad = Math.abs(d);
  if (ad < 0.2) return 'negligible';
  if (ad < 0.5) return 'small';
  if (ad < 0.8) return 'medium';
  return 'large';
}

export function dPracticalMeaning(d: number): string {
  const ad = Math.abs(d);
  if (ad < 0.2) {
    return "in practice, this gap is small enough that a teacher likely wouldn't notice it lesson-to-lesson, even though it's statistically real";
  }
  if (ad < 0.5) {
    return 'in practice, this is a real but modest gap — visible in the data, though not a dramatic difference day-to-day';
  }
  if (ad < 0.8) {
    return 'in practice, this is a meaningful, noticeable gap between the two groups — the kind of difference likely to show up in how students handle related tasks';
  }
  return 'in practice, this is a substantial gap — one group is clearly and consistently outperforming the other on this specific measure';
}

export function runTwoSampleTTest(
  colLabel: string,
  nameA: string,
  dataA: number[],
  nameB: string,
  dataB: number[],
): TtestColumnStat | null {
  if (dataA.length < 2 || dataB.length < 2) return null;
  const n1 = dataA.length;
  const n2 = dataB.length;
  const m1 = mean(dataA) ?? 0;
  const m2 = mean(dataB) ?? 0;
  const v1 = variance(dataA);
  const v2 = variance(dataB);
  const sd1 = Math.sqrt(v1);
  const sd2 = Math.sqrt(v2);

  const largerVar = Math.max(v1, v2);
  const smallerVar = Math.min(v1, v2);
  const dfLarge = v1 >= v2 ? n1 - 1 : n2 - 1;
  const dfSmall = v1 >= v2 ? n2 - 1 : n1 - 1;
  const F = smallerVar === 0 ? (largerVar === 0 ? 1 : Infinity) : largerVar / smallerVar;
  const fP = F === Infinity ? 0 : F === 1 && largerVar === 0 ? 1 : fTestPValue(F, dfLarge, dfSmall);
  const equalVarAssumed = fP >= 0.05;

  const dfStudent = n1 + n2 - 2;
  const pooledVar = ((n1 - 1) * v1 + (n2 - 1) * v2) / dfStudent;
  const seStudent = Math.sqrt(pooledVar * (1 / n1 + 1 / n2));
  const tStudent = seStudent === 0 ? 0 : (m1 - m2) / seStudent;
  const pStudent = seStudent === 0 ? (m1 === m2 ? 1 : 0) : tTestPValue(tStudent, dfStudent);

  const seWelch = Math.sqrt(v1 / n1 + v2 / n2);
  const tWelch = seWelch === 0 ? 0 : (m1 - m2) / seWelch;
  const welchDenom = Math.pow(v1 / n1, 2) / (n1 - 1) + Math.pow(v2 / n2, 2) / (n2 - 1);
  const dfWelch = welchDenom === 0 ? dfStudent : Math.pow(v1 / n1 + v2 / n2, 2) / welchDenom;
  const pWelch = seWelch === 0 ? (m1 === m2 ? 1 : 0) : tTestPValue(tWelch, dfWelch);

  const pooledSD = Math.sqrt(pooledVar);
  const d = cohensD(m1, m2, pooledSD);

  const tCrit = tCritical(dfWelch, 0.05);
  const diff = m1 - m2;
  const ciLow = diff - tCrit * seWelch;
  const ciHigh = diff + tCrit * seWelch;

  const recommended: "Student's" | "Welch's" = equalVarAssumed ? "Student's" : "Welch's";
  const pValue = equalVarAssumed ? pStudent : pWelch;
  const sig = pValue < 0.05;

  return {
    colLabel,
    nameA,
    nameB,
    dataA,
    dataB,
    n1,
    n2,
    m1,
    m2,
    sd1,
    sd2,
    F,
    fP,
    equalVarAssumed,
    tStudent,
    dfStudent,
    pStudent,
    tWelch,
    dfWelch,
    pWelch,
    cohensD: d,
    diff,
    ciLow,
    ciHigh,
    recommended,
    pValue,
    sig,
    higherName: diff >= 0 ? nameA : nameB,
    lowerName: diff >= 0 ? nameB : nameA,
    absDiff: Math.abs(diff),
  };
}

export function unionFind(n: number) {
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(x: number): number {
    return parent[x] === x ? x : (parent[x] = find(parent[x]));
  }
  function union(a: number, b: number) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  }
  return { find, union };
}

export function hierarchicalCluster(
  names: string[],
  distanceFn: (i: number, j: number) => number | null,
): DendrogramNode | null {
  const n = names.length;
  if (n === 0) return null;

  const makeEmptyNode = (name: string, index: number): DendrogramNode => ({
    type: 'leaf',
    name,
    index,
    leaves: [index],
    id: name,
    count: 1,
    students: 0,
    strongIdx: -1,
    weakIdx: -1,
    profile: SKILLS.map(() => null),
    leafNames: [name],
  });

  if (n === 1) return makeEmptyNode(names[0], 0);

  const pairDist: Record<string, number | null> = {};
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      pairDist[`${i}-${j}`] = distanceFn(i, j);
    }
  }
  const getDist = (i: number, j: number) => (i < j ? pairDist[`${i}-${j}`] : pairDist[`${j}-${i}`]);

  let clusters: Array<{ leaves: number[]; node: DendrogramNode }> = names.map((name, i) => ({
    leaves: [i],
    node: makeEmptyNode(name, i),
  }));

  while (clusters.length > 1) {
    let bestA = -1;
    let bestB = -1;
    let bestD = Infinity;
    for (let a = 0; a < clusters.length; a++) {
      for (let b = a + 1; b < clusters.length; b++) {
        let sum = 0;
        let count = 0;
        clusters[a].leaves.forEach((i) =>
          clusters[b].leaves.forEach((j) => {
            const d = getDist(i, j);
            if (d !== null) {
              sum += d;
              count++;
            }
          }),
        );
        if (count === 0) continue;
        const avgD = sum / count;
        if (avgD < bestD) {
          bestD = avgD;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestA === -1) break;
    const leaves = clusters[bestA].leaves.concat(clusters[bestB].leaves);
    const merged: { leaves: number[]; node: DendrogramNode } = {
      leaves,
      node: {
        type: 'merge',
        distance: bestD,
        left: clusters[bestA].node,
        right: clusters[bestB].node,
        leaves,
        id: '',
        count: 0,
        students: 0,
        strongIdx: -1,
        weakIdx: -1,
        profile: SKILLS.map(() => null),
        leafNames: [],
      },
    };
    clusters = clusters.filter((_, idx) => idx !== bestA && idx !== bestB);
    clusters.push(merged);
  }
  return clusters[0].node;
}

export function annotateDendrogramNode(
  node: DendrogramNode,
  skillMeansByName: Record<string, (number | null)[]>,
  studentCountByName: Record<string, number>,
): void {
  if (node.type === 'leaf' && node.name !== undefined) {
    const profile = skillMeansByName[node.name] || SKILLS.map(() => null);
    let sIdx = -1;
    let wIdx = -1;
    profile.forEach((v, j) => {
      if (v !== null) {
        if (sIdx === -1 || v > (profile[sIdx] ?? -Infinity)) sIdx = j;
        if (wIdx === -1 || v < (profile[wIdx] ?? Infinity)) wIdx = j;
      }
    });
    node.count = 1;
    node.students = studentCountByName[node.name] || 0;
    node.strongIdx = sIdx;
    node.weakIdx = wIdx;
    node.profile = profile;
    node.leafNames = [node.name];
    node.id = node.name;
    return;
  }

  if (node.left) annotateDendrogramNode(node.left, skillMeansByName, studentCountByName);
  if (node.right) annotateDendrogramNode(node.right, skillMeansByName, studentCountByName);
  node.count = (node.left?.count ?? 0) + (node.right?.count ?? 0);
  node.students = (node.left?.students ?? 0) + (node.right?.students ?? 0);

  const leafNames: string[] = [];
  const collect = (n: DendrogramNode) => {
    if (n.type === 'leaf' && n.name !== undefined) leafNames.push(n.name);
    else {
      if (n.left) collect(n.left);
      if (n.right) collect(n.right);
    }
  };
  collect(node);
  node.leafNames = leafNames;
  node.id = leafNames.slice().sort().join('\u0001');

  const realProfile = SKILLS.map((_, j) => {
    const vals = leafNames
      .map((nm) => (skillMeansByName[nm] ? skillMeansByName[nm][j] : null))
      .filter((v): v is number => v !== null);
    return vals.length ? mean(vals) : null;
  });
  let sIdx = -1;
  let wIdx = -1;
  realProfile.forEach((v, j) => {
    if (v !== null) {
      if (sIdx === -1 || v > (realProfile[sIdx] ?? -Infinity)) sIdx = j;
      if (wIdx === -1 || v < (realProfile[wIdx] ?? Infinity)) wIdx = j;
    }
  });
  node.strongIdx = sIdx;
  node.weakIdx = wIdx;
  node.profile = realProfile;
}

export function computeManualClusters(root: DendrogramNode | null, selectedIds: Set<string>): string[][] {
  if (!root || selectedIds.size === 0) return [];
  const leafToOwner: Record<string, string | null> = {};
  const walk = (node: DendrogramNode, currentOwnerId: string | null) => {
    const owner = selectedIds.has(node.id) ? node.id : currentOwnerId;
    if (node.type === 'leaf' && node.name !== undefined) {
      leafToOwner[node.name] = owner;
      return;
    }
    if (node.left) walk(node.left, owner);
    if (node.right) walk(node.right, owner);
  };
  walk(root, null);
  const groups: Record<string, string[]> = {};
  Object.entries(leafToOwner).forEach(([leafName, ownerId]) => {
    if (ownerId === null) return;
    if (!groups[ownerId]) groups[ownerId] = [];
    groups[ownerId].push(leafName);
  });
  return Object.values(groups);
}
