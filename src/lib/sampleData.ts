import { BEBRAS_TIER_POINTS, SKILLS } from './types';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SampleQuestion {
  name: string;
  tier: 'Easy' | 'Medium' | 'Hard';
  vecA: number[];
  vecB: number[];
  difficulty: number;
}

const SAMPLE_QUESTIONS: SampleQuestion[] = [
  // Easy (6)
  { name: 'Beaver Crossing', tier: 'Easy', vecA: [1, 0, 0, 1, 0, 0, 1, 0], vecB: [1, 0, 0, 1, 0, 0, 1, 0], difficulty: 0.22 },
  { name: 'Color Tiles', tier: 'Easy', vecA: [0, 1, 0, 0, 0, 0, 1, 0], vecB: [0, 1, 0, 0, 0, 0, 1, 0], difficulty: 0.26 },
  { name: 'Apple Harvest', tier: 'Easy', vecA: [0, 0, 1, 0, 0, 1, 0, 0], vecB: [0, 0, 1, 0, 0, 1, 0, 0], difficulty: 0.30 },
  { name: 'Log Stack', tier: 'Easy', vecA: [0, 0, 0, 1, 0, 0, 1, 1], vecB: [0, 0, 0, 1, 0, 0, 1, 1], difficulty: 0.32 },
  { name: 'Bridge Signs', tier: 'Easy', vecA: [1, 1, 0, 0, 1, 0, 0, 0], vecB: [1, 1, 0, 0, 1, 0, 0, 0], difficulty: 0.35 },
  { name: 'Robot Arrows', tier: 'Easy', vecA: [0, 0, 0, 0, 0, 1, 1, 1], vecB: [0, 0, 0, 0, 1, 1, 1, 1], difficulty: 0.38 }, // disputed Evaluation
  // Medium (6)
  { name: 'Train Switches', tier: 'Medium', vecA: [1, 0, 1, 1, 0, 0, 0, 0], vecB: [1, 0, 1, 1, 0, 0, 0, 0], difficulty: 0.44 },
  { name: 'Pattern Beads', tier: 'Medium', vecA: [0, 1, 0, 0, 1, 1, 0, 0], vecB: [0, 1, 0, 0, 1, 1, 0, 0], difficulty: 0.48 },
  { name: 'Garden Maze', tier: 'Medium', vecA: [0, 0, 1, 0, 0, 1, 1, 0], vecB: [0, 0, 1, 1, 0, 1, 1, 0], difficulty: 0.52 }, // disputed Logical Reasoning
  { name: 'Cipher Wheel', tier: 'Medium', vecA: [1, 1, 0, 1, 0, 0, 0, 1], vecB: [1, 1, 0, 1, 0, 0, 0, 1], difficulty: 0.55 },
  { name: 'Parcel Sort', tier: 'Medium', vecA: [0, 0, 1, 0, 1, 1, 0, 0], vecB: [0, 0, 1, 0, 1, 1, 0, 0], difficulty: 0.57 },
  { name: 'Buggy Clock', tier: 'Medium', vecA: [0, 0, 0, 1, 0, 0, 1, 1], vecB: [0, 0, 0, 1, 0, 0, 1, 1], difficulty: 0.60 },
  // Hard (6)
  { name: 'River Ferries', tier: 'Hard', vecA: [1, 0, 1, 1, 1, 0, 0, 0], vecB: [1, 0, 1, 1, 1, 0, 0, 0], difficulty: 0.63 },
  { name: 'Signal Towers', tier: 'Hard', vecA: [0, 1, 1, 0, 1, 1, 0, 0], vecB: [0, 1, 1, 0, 1, 1, 0, 0], difficulty: 0.67 },
  { name: 'Night Market', tier: 'Hard', vecA: [1, 0, 0, 1, 0, 1, 0, 1], vecB: [1, 0, 0, 1, 1, 1, 0, 1], difficulty: 0.71 }, // disputed Evaluation
  { name: 'Mirror Grid', tier: 'Hard', vecA: [0, 1, 0, 1, 1, 0, 1, 0], vecB: [0, 1, 0, 1, 1, 0, 1, 0], difficulty: 0.74 },
  { name: 'Shortest Trail', tier: 'Hard', vecA: [1, 0, 1, 0, 1, 1, 0, 0], vecB: [1, 0, 1, 0, 1, 1, 0, 0], difficulty: 0.77 },
  { name: 'Circuit Trace', tier: 'Hard', vecA: [0, 0, 1, 1, 0, 1, 1, 1], vecB: [0, 0, 1, 1, 0, 1, 1, 1], difficulty: 0.80 },
];

const SCHOOLS = [
  { name: 'Sahyadri Public School', state: 'Maharashtra', district: 'Pune', pm: 'Ananya Deshmukh', tt: 'Rohan Joshi', lead: 'Meera Kulkarni', abilityBias: 0.34, debugPenalty: -0.05 },
  { name: 'Deccan Vidya Mandir', state: 'Maharashtra', district: 'Pune', pm: 'Ananya Deshmukh', tt: 'Rohan Joshi', lead: 'Meera Kulkarni', abilityBias: 0.25, debugPenalty: -0.10 },
  { name: 'Shastri Memorial High', state: 'Maharashtra', district: 'Pune', pm: 'Ananya Deshmukh', tt: 'Kiran Patil', lead: 'Meera Kulkarni', abilityBias: 0.06, debugPenalty: -0.14 },
  { name: 'Vidarbha Scholars Academy', state: 'Maharashtra', district: 'Nagpur', pm: 'Suresh Iyer', tt: 'Priya Nair', lead: 'Vikram Rao', abilityBias: 0.14, debugPenalty: -0.12 },
  { name: 'Orange City High', state: 'Maharashtra', district: 'Nagpur', pm: 'Suresh Iyer', tt: 'Priya Nair', lead: 'Vikram Rao', abilityBias: -0.02, debugPenalty: -0.18 },
  { name: 'Godavari Valley School', state: 'Maharashtra', district: 'Nashik', pm: 'Suresh Iyer', tt: 'Deepak Shah', lead: 'Vikram Rao', abilityBias: -0.14, debugPenalty: -0.22 },
  { name: 'Panchavati Secondary', state: 'Maharashtra', district: 'Nashik', pm: 'Ananya Deshmukh', tt: 'Deepak Shah', lead: 'Meera Kulkarni', abilityBias: -0.22, debugPenalty: -0.24 },
  { name: 'Ellora Model School', state: 'Maharashtra', district: 'Aurangabad', pm: 'Suresh Iyer', tt: 'Neha Verma', lead: 'Vikram Rao', abilityBias: -0.26, debugPenalty: -0.26 },
  { name: 'Sabarmati Bright School', state: 'Gujarat', district: 'Ahmedabad', pm: 'Kavita Mehta', tt: 'Arjun Dave', lead: 'Nikhil Bhatt', abilityBias: 0.29, debugPenalty: -0.08 },
  { name: 'Narmada Vidyalaya', state: 'Gujarat', district: 'Surat', pm: 'Kavita Mehta', tt: 'Pooja Desai', lead: 'Nikhil Bhatt', abilityBias: 0.02, debugPenalty: -0.12 },
  { name: 'Tapi Crescent High', state: 'Gujarat', district: 'Surat', pm: 'Kavita Mehta', tt: 'Pooja Desai', lead: 'Nikhil Bhatt', abilityBias: -0.18, debugPenalty: -0.20 },
  { name: 'Girnar Heritage School', state: 'Gujarat', district: 'Rajkot', pm: 'Kavita Mehta', tt: 'Arjun Dave', lead: 'Nikhil Bhatt', abilityBias: -0.06, debugPenalty: -0.16 },
];

const FIRST_NAMES = ['Aarav', 'Diya', 'Kabir', 'Isha', 'Vihaan', 'Anvi', 'Reyansh', 'Saanvi', 'Aditya', 'Mira', 'Arjun', 'Riya', 'Dev', 'Tara', 'Kunal', 'Nisha'];
const LAST_NAMES = ['Patil', 'Sharma', 'Desai', 'Kulkarni', 'Joshi', 'Nair', 'Shah', 'Rao', 'Verma', 'Mehta', 'Bhatt', 'Chavan'];

function buildRawSampleRows(seed: number, count: number, programBoost: number, prefix: string): string[][] {
  const rand = mulberry32(seed);
  const header = [
    'Category',
    'Team Leader Username',
    'First Name',
    'Last Name',
    'Language',
    'Gender',
    'Achievement',
    'School Name',
    'State',
    'District',
    'PM',
    'Instructor',
    'Lead',
    'Team Leader Standard',
    ...SAMPLE_QUESTIONS.map((q) => q.name),
    'Team Rank',
    'Total',
  ];

  const rows: string[][] = [header];
  const grades = ['7', '8', '9'];
  const genders = ['Female', 'Male'];

  for (let i = 0; i < count; i++) {
    const school = SCHOOLS[i % SCHOOLS.length];
    const grade = grades[Math.floor(rand() * grades.length)];
    const category = i % 3 === 0 ? 'Bhaskara' : 'Brahmagupta';
    const language =
      school.state === 'Gujarat'
        ? rand() < 0.65
          ? 'English'
          : 'Hindi'
        : rand() < 0.55
          ? 'English'
          : rand() < 0.78
            ? 'Marathi'
            : 'Hindi';
    const gender = i === 19 || i === 58 ? 'Other' : genders[i % 2];
    const catBoost = category === 'Bhaskara' ? -0.06 : 0.03;
    const langBoost = language === 'English' ? 0.04 : language === 'Marathi' ? -0.03 : -0.01;
    const genderBoost = gender === 'Female' ? 0.02 : gender === 'Male' ? -0.01 : 0;

    const ability = Math.max(
      -0.45,
      Math.min(0.45, school.abilityBias + programBoost + catBoost + langBoost + genderBoost + (rand() - 0.5) * 0.6),
    );
    const fname = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
    const lname = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];

    let username = `${prefix}_u${String(i + 1).padStart(3, '0')}`;
    if (i === 14) username = '';
    if (i === 27) username = 'NA';
    if (i === 43) username = '0';

    let total = 0;
    const answers = SAMPLE_QUESTIONS.map((q) => {
      const pts = BEBRAS_TIER_POINTS[q.tier];
      const touchesDebug = q.vecA[7] === 1;
      const skillMod = touchesDebug ? school.debugPenalty : 0;
      const probCorrect = Math.max(0.08, Math.min(0.95, 0.58 + ability + skillMod - (q.difficulty - 0.45) * 0.95));
      const r = rand();
      let score = 0;
      if (r < probCorrect) score = pts.correct;
      else if (r < probCorrect + 0.16) score = 0; // skipped
      else score = pts.wrong;
      total += score;
      return String(score);
    });

    const achievement =
      total >= 110 ? 'Distinction' : total >= 70 ? 'Merit' : total >= 35 ? 'Credit' : 'Participation';

    rows.push([
      category,
      username,
      fname,
      lname,
      language,
      gender,
      achievement,
      school.name,
      school.state,
      school.district,
      school.pm,
      school.tt,
      school.lead,
      grade,
      ...answers,
      String(Math.max(1, Math.round(140 - total))),
      String(total),
    ]);
  }

  // Add 3 intentional duplicate usernames so deduplication audit is informative
  for (const dupIdx of [3, 9, 18]) {
    const copy = rows[dupIdx].slice();
    copy[copy.length - 1] = String(parseInt(copy[copy.length - 1], 10) + 6);
    rows.push(copy);
  }

  return rows;
}

function buildFrameworkRows(variant: 'A' | 'B'): string[][] {
  const header = ['Question', ...SKILLS];
  return [
    header,
    ...SAMPLE_QUESTIONS.map((q) => [q.name, ...(variant === 'A' ? q.vecA : q.vecB).map(String)]),
  ];
}

export interface SampleDatasetBundle {
  prototypeRaw: { label: string; rows: string[][] };
  propagateRaw: { label: string; rows: string[][] };
  frameworkA: { label: string; rows: string[][] };
  frameworkB: { label: string; rows: string[][] };
}

export function createSampleDatasetBundle(): SampleDatasetBundle {
  return {
    prototypeRaw: {
      label: 'Prototype_Bebras_Raw_Data_Brahmagupta_English.csv',
      rows: buildRawSampleRows(202601, 96, 0.04, 'proto'),
    },
    propagateRaw: {
      label: 'Propagate_Bebras_Raw_Data_Brahmagupta_English.csv',
      rows: buildRawSampleRows(202609, 84, -0.09, 'prop'),
    },
    frameworkA: {
      label: 'Brahmagupta_Framework_v1.csv',
      rows: buildFrameworkRows('A'),
    },
    frameworkB: {
      label: 'Brahmagupta_Framework_v2.csv',
      rows: buildFrameworkRows('B'),
    },
  };
}
