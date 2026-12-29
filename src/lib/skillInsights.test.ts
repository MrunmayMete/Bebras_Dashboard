import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeSkillMasteryInsights,
  computeSkillTransitionNetwork,
  computeStudentSupportAnalysis,
  THRESHOLD_DEFINITIONS,
} from './skillInsights';
import { SKILLS, type RoleColumns } from './types';

const EMPTY_ROLES: RoleColumns = {
  username: 0,
  firstname: -1,
  lastname: -1,
  language: -1,
  gender: -1,
  achievement: -1,
  school: 1,
  standard: 2,
  group: -1,
  state: -1,
  district: -1,
  pm: -1,
  instructor: -1,
  lead: -1,
  total: -1,
};

function makeRow(vals: (number | null)[]): (number | null)[] {
  return SKILLS.map((_, i) => (i < vals.length ? vals[i] : null));
}

test('THRESHOLD_DEFINITIONS documents all 6 threshold groups with required fields', () => {
  assert.equal(THRESHOLD_DEFINITIONS.length, 6);
  const ids = THRESHOLD_DEFINITIONS.map((d) => d.id);
  assert.deepEqual(ids, [
    'benchmark',
    'masteryThreshold',
    'schoolCluster',
    'skillClusterThreshold',
    'outperformMargin',
    'cdmBinarizeRule',
  ]);
  for (const def of THRESHOLD_DEFINITIONS) {
    assert.ok(def.name.length > 0);
    assert.ok(def.measures.length > 10);
    assert.ok(def.usedIn.length > 10);
    assert.ok(def.changingEffect.length > 10);
  }
});

test('computeSkillMasteryInsights updates percentages, status, and missing counts across thresholds', () => {
  const matrix: (number | null)[][] = [
    makeRow([20, 80, null, 50, 90, 90]),
    makeRow([40, 80, null, 50, 90, 90]),
    makeRow([60, 80, null, 50, 90, 90]),
    makeRow([80, 20, null, 50, 90, 90]),
    makeRow([100, 10, null, null, 90, 90]),
    makeRow([null, 90, null, 50, 90, 90]),
  ];

  const at50 = computeSkillMasteryInsights(matrix, 50, 'scoring');
  // Skill 0: [20,40,60,80,100], 1 missing -> 3/5 = 60% met, 2/5 = 40% below
  assert.equal(at50[0].observedCount, 5);
  assert.equal(at50[0].missingCount, 1);
  assert.equal(at50[0].metCount, 3);
  assert.equal(at50[0].belowCount, 2);
  assert.equal(at50[0].metPct, 60);
  assert.equal(at50[0].belowPct, 40);
  assert.equal(at50[0].status, 'Majority meeting');
  assert.match(at50[0].insightSentence, /60\.0% \(3\/5\)/);
  assert.match(at50[0].insightSentence, /40\.0% \(2\/5\)/);
  assert.match(at50[0].insightSentence, /1 missing excluded/);

  // Skill 2: all missing
  assert.equal(at50[2].observedCount, 0);
  assert.equal(at50[2].metPct, null);
  assert.equal(at50[2].belowPct, null);
  assert.equal(at50[2].status, 'No observations');

  // Raising threshold to 80% changes Skill 0 to 2/5 = 40% met (Split)
  const at80 = computeSkillMasteryInsights(matrix, 80, 'cdm');
  assert.equal(at80[0].metCount, 2);
  assert.equal(at80[0].belowCount, 3);
  assert.equal(at80[0].status, 'Split');
  assert.match(at80[0].insightSentence, /DINA posterior probability/);
  assert.equal(at80[3].metCount, 0);
  assert.equal(at80[3].status, 'Below majority');

  // Raising threshold to 25% puts Skill 0 at 4/5 = 80% met
  const at25 = computeSkillMasteryInsights(matrix, 25, 'scoring');
  assert.equal(at25[0].metCount, 4);
  assert.equal(at25[0].belowCount, 1);
  assert.equal(at25[0].metPct, 80);
});

test('computeSkillMasteryInsights reports Insufficient data when observedCount < minSupport', () => {
  const matrix: (number | null)[][] = [
    makeRow([70]),
    makeRow([80]),
    makeRow([20]),
  ];
  const res = computeSkillMasteryInsights(matrix, 50, 'scoring', 5);
  assert.equal(res[0].status, 'Insufficient data');
  assert.match(res[0].insightSentence, /inconclusive/);
});

test('computeSkillTransitionNetwork computes asymmetric conditional probabilities, marginal distinction, zero transitions, and low-n handling', () => {
  // Construct 6 students so denominators >= 5 when intended
  // Skill 0 (A): all 6 master (>=50)
  // Skill 1 (B): 3 of 6 master (>=50)
  // Skill 2 (C): 0 of 6 master (<50) -> zero transitions A -> C, no_source_mastery C -> A
  // Skill 3 (D): 2 of 6 master -> insufficient_data when D is source (<5)
  const matrix: (number | null)[][] = [
    makeRow([80, 80, 10, 80]),
    makeRow([80, 80, 20, 80]),
    makeRow([80, 80, 30, 10]),
    makeRow([80, 20, 10, 10]),
    makeRow([80, 20, 20, 10]),
    makeRow([80, 20, 30, 10]),
  ];

  const net = computeSkillTransitionNetwork(matrix, 50, 5);

  // A -> B: 3/6 = 0.50 (observed)
  const aToB = net.matrix[0][1]!;
  assert.equal(aToB.status, 'observed');
  assert.equal(aToB.sourceMet, 6);
  assert.equal(aToB.bothMet, 3);
  assert.equal(aToB.probability, 0.5);
  assert.equal(aToB.targetMarginalInJoint, 0.5);

  // B -> A: 3/3 = 1.00, but sourceMet=3 < 5 -> insufficient_data
  const bToA = net.matrix[1][0]!;
  assert.equal(bToA.sourceMet, 3);
  assert.equal(bToA.bothMet, 3);
  assert.equal(bToA.status, 'insufficient_data');

  // A -> C: 0/6 -> zero_transitions
  const aToC = net.matrix[0][2]!;
  assert.equal(aToC.sourceMet, 6);
  assert.equal(aToC.bothMet, 0);
  assert.equal(aToC.probability, 0);
  assert.equal(aToC.status, 'zero_transitions');

  // C -> A: sourceMet = 0 -> no_source_mastery, probability = null
  const cToA = net.matrix[2][0]!;
  assert.equal(cToA.sourceMet, 0);
  assert.equal(cToA.probability, null);
  assert.equal(cToA.status, 'no_source_mastery');
  assert.match(net.perSkill[2].insightSentence, /denominator is 0/);

  // Asymmetry check with minSupport = 2
  const netLow = computeSkillTransitionNetwork(matrix, 50, 2);
  assert.equal(netLow.matrix[0][1]!.probability, 0.5); // P(B|A) = 3/6
  assert.equal(netLow.matrix[1][0]!.probability, 1.0); // P(A|B) = 3/3
  assert.equal(netLow.perSkill[0].strongestOutgoing?.toIdx, 1);
  assert.match(netLow.perSkill[0].insightSentence, /50\.0% \(3\/6\)/);
  assert.match(netLow.perSkill[0].insightSentence, /0 co-mastering/);
});

test('computeSkillTransitionNetwork excludes pairs with missing values from joint denominator', () => {
  const matrix: (number | null)[][] = [
    makeRow([80, 80]),
    makeRow([80, 80]),
    makeRow([80, 80]),
    makeRow([80, 20]),
    makeRow([80, 20]),
    makeRow([80, null]), // missing on B -> excluded from jointObserved
  ];
  const net = computeSkillTransitionNetwork(matrix, 50, 5);
  const aToB = net.matrix[0][1]!;
  assert.equal(aToB.jointObserved, 5);
  assert.equal(aToB.sourceMet, 5);
  assert.equal(aToB.bothMet, 3);
  assert.equal(aToB.probability, 0.6);
  assert.equal(net.perSkill[1].missingCount, 1);
});

test('computeStudentSupportAnalysis flags exact low skills by masteryThreshold, never flags skills >= threshold, and tracks missing skills', () => {
  const students = [
    ['u1', 'School A', '8'],
    ['u2', 'School A', '8'],
    ['u3', 'School B', '9'],
  ];
  // u1: skill 0=30 (<50), skill 1=49 (<50), skill 2=50 (>=50), skill 3=80, skill 4=null
  // u2: all >= 70
  // u3: skill 0=35 (<50), all others >= 60 -> overall mean > 40 and only 1 low skill -> NOT flagged
  const matrix: (number | null)[][] = [
    [30, 49, 50, 80, null, 70, 70, 70],
    [80, 80, 80, 80, 80, 80, 80, 80],
    [35, 60, 60, 60, 60, 60, 60, 60],
  ];
  const totalPcts = [55, 80, 60];

  const at50 = computeStudentSupportAnalysis(students, EMPTY_ROLES, matrix, totalPcts, 50, 40, 'scoring');
  assert.equal(at50.allRows.length, 3);
  assert.equal(at50.allRows.find((r) => r.username === 'u2')?.lowSkills.length, 0);
  assert.equal(at50.roster.length, 1);
  assert.equal(at50.roster[0].username, 'u1');
  assert.deepEqual(
    at50.roster[0].lowSkills.map((l) => l.skill),
    [SKILLS[0], SKILLS[1]], // sorted ascending by value: 30 then 49; skill 2 (50) NOT flagged
  );
  assert.deepEqual(at50.roster[0].missingSkills, [SKILLS[4]]);
  assert.equal(at50.roster[0].flaggedReason, '≥2 skills < 50%');
  assert.equal(at50.studentsWithMissingSkills, 1);
  assert.equal(at50.sourceLabel, 'Observed Bebras scoring %');

  // Group summary: skill 0 has 2/3 below 50%, skill 4 has 0/2 below and 1 missing
  assert.equal(at50.groupSummary[0].belowCount, 2);
  assert.equal(at50.groupSummary[0].observedCount, 3);
  assert.equal(at50.groupSummary[4].observedCount, 2);
  assert.equal(at50.groupSummary[4].missingCount, 1);
  assert.equal(at50.groupSummary[4].belowCount, 0);

  // Raising masteryThreshold to 65% flags u1 AND u3, and reflects CDM source label
  const at65 = computeStudentSupportAnalysis(students, EMPTY_ROLES, matrix, totalPcts, 65, 40, 'cdm');
  assert.equal(at65.roster.length, 2);
  assert.equal(at65.sourceLabel, 'DINA posterior probability %');
  const u3 = at65.roster.find((r) => r.username === 'u3')!;
  assert.equal(u3.lowSkills.length, 8); // 35 and seven 60s are all < 65%
});
