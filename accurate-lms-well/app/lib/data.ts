// ─────────────────────────────────────────────────────────
// Accurate Academy LMS — Centralised course & cohort data
// Option A: Strict 1-to-1 mapping from Course_Video_Titles_List-2.xlsx
// 4 Units + 1 Standalone across 5 Portal Categories
// ─────────────────────────────────────────────────────────

export type PortalCategoryId =
  | 'gdt-fundamentals'
  | 'limits-fits-tolerances'
  | 'cmm-operations'
  | 'quality-inspection'
  | 'msa-grr';

export type PortalCategory = {
  id: PortalCategoryId;
  number: number;
  label: string;
  status: 'active' | 'coming-soon';
  description: string;
};

export const PORTAL_CATEGORIES: PortalCategory[] = [
  {
    id: 'gdt-fundamentals',
    number: 1,
    label: 'GD&T Fundamentals',
    status: 'active',
    description:
      'Unit 1: Geometric Dimensioning & Tolerancing (ASME Y14.5), 9 chapters covering symbology, datums, tolerance families, and modifiers.',
  },
  {
    id: 'limits-fits-tolerances',
    number: 2,
    label: 'ISO 286 Limits & Fits',
    status: 'coming-soon',
    description:
      'Unit 4: ISO 286 Limits, Fits & Tolerances, 6 chapters covering IT grades, hole/shaft tolerance classes, and fit systems.',
  },
  {
    id: 'cmm-operations',
    number: 3,
    label: 'CMM Operations & Programming',
    status: 'coming-soon',
    description:
      'Unit 2: CMM - 3D Coordinate Measuring Machine, 10 chapters (13 videos incl. 3A-3D probing) covering calibration, feature construction, and CAD.',
  },
  {
    id: 'quality-inspection',
    number: 4,
    label: 'ISO 9001:2015 QMS',
    status: 'coming-soon',
    description:
      'Unit 3: ISO 9001:2015 Quality Management System, 8 chapters covering Quality Management Principles, PDCA, and Clauses 4 to 9.',
  },
  {
    id: 'msa-grr',
    number: 5,
    label: 'MSA & Gage R&R',
    status: 'coming-soon',
    description:
      'Standalone: Measurement System Analysis (AIAG MSA 4th Ed.), 1 comprehensive module on Gage R&R and measurement variation.',
  },
];

/* ── Course & Unit types ──────────────────────────────── */

export type VideoLanguage = 'en' | 'kn' | 'mr';

export type LanguageVideoSources = {
  en: string;
  kn?: string;
  mr?: string;
};

export type StarDistribution = {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
};

export type CourseRatingSummary = {
  starDistribution: StarDistribution;
  totalRatings: number;
  averageRating: number;
};

export function computeRatingSummary(dist: StarDistribution): CourseRatingSummary {
  const totalRatings = dist[5] + dist[4] + dist[3] + dist[2] + dist[1];
  const weighted = dist[5] * 5 + dist[4] * 4 + dist[3] * 3 + dist[2] * 2 + dist[1] * 1;
  const averageRating = totalRatings > 0 ? Number((weighted / totalRatings).toFixed(2)) : 0;
  return { starDistribution: dist, totalRatings, averageRating };
}

export type Lesson = {
  no: string;
  title: string;
  unitTitle?: string;
  duration: string;
  state: 'completed' | 'current' | 'locked' | 'preview' | 'coming-soon';
  summary: string;
  videoUrl?: string;
  videoUrls?: LanguageVideoSources;
  sourceFile?: string;
  ratingSummary?: CourseRatingSummary;
};

export type CourseUnit = {
  id: string;
  unitLabel: string;
  title: string;
  description?: string;
  chapters: Lesson[];
};

export type CourseQualityMetrics = {
  viewsCount: number;
  completedLearners: number;
  pausedOrDroppedCount: number;
  completionRate: number;
};

export type CourseDetail = {
  id: string;
  courseCode: string;
  category: string;
  categoryId: PortalCategoryId;
  categoryLabel: string;
  status: 'active' | 'coming-soon';
  eyebrow: string;
  title: string;
  shortTitle: string;
  description: string;
  units: CourseUnit[];
  lessons: Lesson[];
  totalDuration: string;
  tone: 'red' | 'lavender' | 'charcoal';
  ratingSummary?: CourseRatingSummary;
  qualityMetrics?: CourseQualityMetrics;
};

/* ── Student types ────────────────────────────────────── */

export type ActivityItem = {
  label: string;
  time: string;
  icon: 'lesson' | 'quiz' | 'enroll' | 'certificate';
};

export type PracticalStatus = 'verified' | 'scheduled' | 'pending';
export type CertificateStatus = 'issued' | 'pending_approval' | 'in_progress' | 'hold' | 'revoked';
export type ProjectedCertWindow = 'certified' | '1-2_weeks' | '3-4_weeks' | 'at_risk';

export type Student = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  batchId: string;
  enrolledAt: string;
  timeSpentMinutes: number;
  enrolledCourses: string[];
  progress: Record<string, number>;
  scores: Record<string, number>;
  completedLessons: Record<string, number[]>;
  chapterScores: Record<number, number>;
  quizAttempts: number;
  practicalStatus: PracticalStatus;
  certificateStatus: CertificateStatus;
  certificateId?: string;
  certificateIssuedAt?: string;
  lastActive: string;
  status: 'active' | 'idle' | 'completed';
  leaderboardPoints: number;
  completionDays: number | null;
  loginDaysLast14: number;
  weeklySessions: number;
  consistencyScore: number;
  firstAttemptPassRate: number;
  projectedCertWindow: ProjectedCertWindow;
  activity: ActivityItem[];
};

export type TrainingBatch = {
  id: string;
  label: string;
  schedule: string;
  mode: 'Hybrid' | 'Self-Paced Online';
  centre: string;
  capacity: number;
  leadInstructor: string;
  status: 'active' | 'completed';
};

export type AuditLogCategory = 'certificates' | 'enrollments' | 'assessments' | 'policies' | 'exports';

export type AuditLogEntry = {
  id: string;
  timestamp: string;
  code: string;
  category: AuditLogCategory;
  actor: string;
  target: string;
  details: string;
  outcome: 'verified' | 'updated' | 'flagged';
};

export type AdminPolicySettings = {
  passPercentage: number;
  maxQuizAttempts: number;
  sequentialUnlock: boolean;
  standardBaseline: 'ASME Y14.5-2018 (R2024)' | 'ISO 1101 GPS';
  practicalRequired: boolean;
};

const AZURE_VIDEOS_BASE = 'https://accuratelmsstorage.blob.core.windows.net/videos';

function buildLanguageVideoUrls(
  fileName: string,
  overrides?: Partial<LanguageVideoSources>,
): LanguageVideoSources {
  const encoded = encodeURIComponent(fileName);
  return {
    en: `${AZURE_VIDEOS_BASE}/${encoded}`,
    kn: `${AZURE_VIDEOS_BASE}/Kannada/${encodeURIComponent(`Kannada ${fileName}`)}`,
    mr: `${AZURE_VIDEOS_BASE}/Marathi/${encodeURIComponent(`Marathi ${fileName}`)}`,
    ...overrides,
  };
}

function buildCourse(
  base: Omit<CourseDetail, 'lessons'> & { units: CourseUnit[] },
): CourseDetail {
  return {
    ...base,
    lessons: base.units.flatMap((u) => u.chapters),
  };
}

export function getCourseChapters(course: CourseDetail): Lesson[] {
  return course.units.flatMap((u) => u.chapters);
}

/* ── Active Course (Unit 1 from Course_Video_Titles_List-2.xlsx) ── */

export const courses: CourseDetail[] = [
  buildCourse({
    id: 'gdt-fundamentals',
    courseCode: 'AGI-GDT-01',
    category: 'GD&T',
    categoryId: 'gdt-fundamentals',
    categoryLabel: 'GD&T Fundamentals',
    status: 'active',
    eyebrow: 'UNIT 1 / ACTIVE PILOT',
    title: 'GD&T Fundamentals for Manufacturing & Inspection',
    shortTitle: 'GD&T Fundamentals',
    description:
      'Build fluency in the language of design intent, from datums and feature control frames to material modifiers, runout, and profile tolerances per ASME Y14.5.',
    totalDuration: '1h 35m',
    tone: 'red',
    ratingSummary: computeRatingSummary({ 5: 68, 4: 24, 3: 6, 2: 2, 1: 0 }),
    qualityMetrics: {
      viewsCount: 412,
      completedLearners: 5,
      pausedOrDroppedCount: 1,
      completionRate: 76,
    },
    units: [
      {
        id: 'unit-1-gdt',
        unitLabel: 'Unit 1',
        title: 'Geometric Dimensioning & Tolerancing (ASME Y14.5)',
        description: '9 chapters covering GD&T symbology, datums, all tolerance families, and material modifiers.',
        chapters: [
          {
            no: '01',
            title: 'Introduction to GD&T Standard',
            unitTitle: 'Unit 1 · Chapter 1',
            duration: '15m 36s',
            state: 'completed',
            summary: 'Foundations of design intent, datums, bilateral tolerances, basic dimensions, and reference temperature.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20ch%201.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 ch 1.mp4', {
              kn: `${AZURE_VIDEOS_BASE}/Kannada/${encodeURIComponent('Kannada Unit 1 Ch 1.mp4')}`,
              mr: `${AZURE_VIDEOS_BASE}/Marathi/${encodeURIComponent('Marathi Unit 1 Ch 1.mp4')}`,
            }),
            sourceFile: 'UNIT-1-CH-1-INTRODUCTION.pptx',
            ratingSummary: computeRatingSummary({ 5: 14, 4: 4, 3: 1, 2: 0, 1: 0 }),
          },
          {
            no: '02',
            title: 'GD&T Symbology & Modifying Symbols',
            unitTitle: 'Unit 1 · Chapter 2',
            duration: '6m 39s',
            state: 'completed',
            summary: 'Decode the 14 geometric symbols, five tolerance families, modifying symbols, and feature callouts.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%202.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 2.mp4'),
            sourceFile: 'UNIT-1-CH-2-SYMBOLOGY.pptx',
            ratingSummary: computeRatingSummary({ 5: 11, 4: 4, 3: 1, 2: 0, 1: 0 }),
          },
          {
            no: '03',
            title: 'Datum Reference Frame & Datum Targets',
            unitTitle: 'Unit 1 · Chapter 3',
            duration: '10m 06s',
            state: 'completed',
            summary: 'Establish 3-2-1 datum reference frames, primary/secondary/tertiary datums, and datum targets.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%203.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 3.mp4'),
            sourceFile: 'UNIT-1-CH-3-DATUM.pptx',
            ratingSummary: computeRatingSummary({ 5: 10, 4: 3, 3: 1, 2: 0, 1: 0 }),
          },
          {
            no: '04',
            title: 'Form Tolerances (Straightness, Flatness, Circularity, Cylindricity)',
            unitTitle: 'Unit 1 · Chapter 4',
            duration: '6m 13s',
            state: 'completed',
            summary: 'Distinguish straightness, flatness, circularity, and cylindricity tolerance zones and inspection methods.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%204.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 4.mp4'),
            sourceFile: 'UNIT-1-CH-4-FORM TOLERANCES.pptx',
            ratingSummary: computeRatingSummary({ 5: 8, 4: 3, 3: 1, 2: 1, 1: 0 }),
          },
          {
            no: '05',
            title: 'Orientation Tolerances (Angularity, Parallelism, Perpendicularity)',
            unitTitle: 'Unit 1 · Chapter 5',
            duration: '13m 26s',
            state: 'current',
            summary: 'Control angular attitude of features relative to datum planes using angularity, parallelism, and perpendicularity.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%205-.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 5-.mp4'),
            sourceFile: 'UNIT-1-CH-5-ORIENTATION TOLERANCES.pptx',
            ratingSummary: computeRatingSummary({ 5: 8, 4: 3, 3: 1, 2: 0, 1: 0 }),
          },
          {
            no: '06',
            title: 'Location Tolerances (Position, Concentricity, Symmetry)',
            unitTitle: 'Unit 1 · Chapter 6',
            duration: '11m 50s',
            state: 'current',
            summary: 'Apply true position, concentricity, and symmetry controls to locate features of size accurately.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%206.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 6.mp4'),
            sourceFile: 'UNIT-1-CH-6-LOCATION TOLERANCES.pptx',
            ratingSummary: computeRatingSummary({ 5: 7, 4: 3, 3: 0, 2: 1, 1: 0 }),
          },
          {
            no: '07',
            title: 'Material Condition Modifiers (MMC, LMC & Bonus Tolerance)',
            unitTitle: 'Unit 1 · Chapter 7',
            duration: '17m 12s',
            state: 'current',
            summary: 'Calculate bonus tolerance and datum shift under Maximum and Least Material Conditions (MMC/LMC).',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%207.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 7.mp4'),
            sourceFile: 'UNIT-1-CH-7-MODIFIERS.pptx',
            ratingSummary: computeRatingSummary({ 5: 5, 4: 2, 3: 1, 2: 0, 1: 0 }),
          },
          {
            no: '08',
            title: 'Runout Tolerances (Circular & Total Runout)',
            unitTitle: 'Unit 1 · Chapter 8',
            duration: '13m 34s',
            state: 'current',
            summary: 'Inspect rotating cylindrical features for circular and total runout relative to a datum axis.',
            videoUrl: 'https://accuratelmsstorage.blob.core.windows.net/videos/Unit%201%20Ch%208.mp4',
            videoUrls: buildLanguageVideoUrls('Unit 1 Ch 8.mp4'),
            sourceFile: 'UNIT-1-CH-8-RUNOUT TOLERANCES.pptx',
            ratingSummary: computeRatingSummary({ 5: 5, 4: 2, 3: 0, 2: 0, 1: 0 }),
          },
          {
            no: '09',
            title: 'Profile Tolerances (Profile of a Line & Surface)',
            unitTitle: 'Unit 1 · Chapter 9',
            duration: 'Coming soon',
            state: 'locked',
            summary: 'Control complex 2D contours and 3D surfaces using bilateral, unilateral, and composite profile callouts.',
            sourceFile: 'UNIT-1-CH-9-PROFILE TOLERANCES.pptx',
          },
        ],
      },
    ],
  }),
];

/* ── Coming Soon Courses (Units 2, 3, 4 & Standalone from Course_Video_Titles_List-2.xlsx) ── */

export const comingSoonCourses: CourseDetail[] = [
  buildCourse({
    id: 'limits-fits-tolerances',
    courseCode: 'AGI-ISO286-04',
    category: 'Limits & Fits',
    categoryId: 'limits-fits-tolerances',
    categoryLabel: 'ISO 286 Limits & Fits',
    status: 'coming-soon',
    eyebrow: 'UNIT 4 / COMING SOON',
    title: 'ISO 286 Limits, Fits & Tolerances',
    shortTitle: 'ISO 286 Limits & Fits',
    description:
      'Decode limit tolerances, International Tolerance (IT) grades, hole/shaft tolerance classes, clearance/transition/interference fits, and industrial case studies.',
    totalDuration: '2h 40m',
    tone: 'lavender',
    units: [
      {
        id: 'unit-4-iso286',
        unitLabel: 'Unit 4',
        title: 'ISO 286 Limits, Fits & Tolerances',
        description: '6 chapters covering Limits, IT Grades, Tolerance Classes, Fit Systems, and Case Studies.',
        chapters: [
          { no: '01', title: 'Introduction to ISO 286 Limits, Fits & Tolerances', unitTitle: 'Unit 4 · Chapter 1', duration: '22 min', state: 'coming-soon', summary: 'Foundational concepts of nominal size, deviations, and mating part assemblies.', sourceFile: 'UNIT-4-CH-1-Introduction - ISO 286 Limits Fit and Tolerances.pptx' },
          { no: '02', title: 'Limit Tolerances & Limits of Size', unitTitle: 'Unit 4 · Chapter 2', duration: '24 min', state: 'coming-soon', summary: 'Calculate upper/lower limits of size and bilateral vs unilateral tolerances.', sourceFile: 'UNIT-4-CH-2- Limit Tolerances.pptx' },
          { no: '03', title: 'International Tolerance (IT) Grades & Fundamental Deviations', unitTitle: 'Unit 4 · Chapter 3', duration: '28 min', state: 'coming-soon', summary: 'Select IT grades (IT01–IT18) and read fundamental deviation charts.', sourceFile: 'UNIT-4-CH-3- International Tolerance Grades.pptx' },
          { no: '04', title: 'ISO Tolerance Classes (Holes & Shafts)', unitTitle: 'Unit 4 · Chapter 4', duration: '26 min', state: 'coming-soon', summary: 'Interpret H7, g6, and standard hole/shaft tolerance class designations.', sourceFile: 'UNIT-4-CH-4 - Tolerances Classes.pptx' },
          { no: '05', title: 'ISO Fit System (Clearance, Transition, Interference & Hole/Shaft Basis)', unitTitle: 'Unit 4 · Chapter 5', duration: '30 min', state: 'coming-soon', summary: 'Distinguish clearance, transition, and interference fits under hole-basis and shaft-basis systems.', sourceFile: 'UNIT-4-CH-5 - ISO FIT System.pptx' },
          { no: '06', title: 'Determination of Fits & Industrial Case Studies', unitTitle: 'Unit 4 · Chapter 6', duration: '30 min', state: 'coming-soon', summary: 'Solve real bearing, shaft, and press-fit engineering selection case studies.', sourceFile: 'UNIT-4-CH-6 - Determination of FITS and Case Studies.pptx' },
        ],
      },
    ],
  }),
  buildCourse({
    id: 'cmm-operations',
    courseCode: 'AGI-CMM-02',
    category: 'CMM',
    categoryId: 'cmm-operations',
    categoryLabel: 'CMM Operations & Programming',
    status: 'coming-soon',
    eyebrow: 'UNIT 2 / COMING SOON',
    title: 'CMM - 3D Coordinate Measuring Machine',
    shortTitle: 'CMM Operations',
    description:
      'Complete 3D CMM training spanning machine types, probing systems (3A–3D), startup & homing, stylus calibration, feature constructions, and CAD model integration.',
    totalDuration: '5h 20m',
    tone: 'charcoal',
    units: [
      {
        id: 'unit-2-cmm',
        unitLabel: 'Unit 2',
        title: 'CMM - 3D Coordinate Measuring Machine',
        description: '10 chapters across 13 video lessons (Chapter 3 split into 3A, 3B, 3C, and 3D probing systems).',
        chapters: [
          { no: '01', title: 'Introduction to 3D Coordinate Measuring Machines (CMM)', unitTitle: 'Unit 2 · Chapter 1', duration: '22 min', state: 'coming-soon', summary: 'Core principles of 3D coordinate metrology and bridge/gantry architectures.', sourceFile: 'UNIT-2-CH-1-INTRODUCTION.pptx' },
          { no: '02', title: 'Types of CMM & Their Industrial Applications', unitTitle: 'Unit 2 · Chapter 2', duration: '24 min', state: 'coming-soon', summary: 'Compare bridge, cantilever, horizontal arm, and shop-floor CMM systems.', sourceFile: 'UNIT-2-CH-2-TYPES OF CMM AND THEIR APPLICATIONS.pptx' },
          { no: '03A', title: 'CMM Probing Systems - Part A: Indexing Probe Heads', unitTitle: 'Unit 2 · Chapter 3A', duration: '18 min', state: 'coming-soon', summary: 'Articulating and indexing probe heads for multi-angle part access.', sourceFile: 'UNIT-2-CH-3-PROBING SYSTEM-A.pptx' },
          { no: '03B', title: 'CMM Probing Systems - Part B: Touch Trigger Probes', unitTitle: 'Unit 2 · Chapter 3B', duration: '18 min', state: 'coming-soon', summary: 'Kinematic touch-trigger probe mechanics and discrete point capture.', sourceFile: 'UNIT-2-CH-3-PPROBING SYSTEM-B.pptx' },
          { no: '03C', title: 'CMM Probing Systems - Part C: Scanning Probe Technology', unitTitle: 'Unit 2 · Chapter 3C', duration: '20 min', state: 'coming-soon', summary: 'Continuous analog scanning for high-density form and profile evaluation.', sourceFile: 'UNIT-2-CH-3-PROBING SYSTEM-C.pptx' },
          { no: '03D', title: 'CMM Probing Systems - Part D: 5-Axis Probe Technology', unitTitle: 'Unit 2 · Chapter 3D', duration: '20 min', state: 'coming-soon', summary: 'Synchronized 5-axis head motion for ultra-fast multi-feature inspection.', sourceFile: 'UNIT-2-CH-3-PROBING SYSTEM-D.pptx' },
          { no: '04', title: 'Preparation for CMM Measurements (Cleanliness, Environment & Clamping)', unitTitle: 'Unit 2 · Chapter 4', duration: '25 min', state: 'coming-soon', summary: 'Thermal soak, part cleanliness, and non-distorting fixture clamping.', sourceFile: 'UNIT-2-CH-4-PREPARATION FOR MEASUREMENTS.pptx' },
          { no: '05', title: 'CMM Machine Startup & Homing Procedure', unitTitle: 'Unit 2 · Chapter 5', duration: '16 min', state: 'coming-soon', summary: 'Air-bearing checks, controller initialization, and machine zero homing.', sourceFile: 'UNIT-2-CH-5-STARTING OF CMM MACHINE.pptx' },
          { no: '06', title: 'Stylus Selection and Probe Calibration', unitTitle: 'Unit 2 · Chapter 6', duration: '28 min', state: 'coming-soon', summary: 'Choose stylus lengths/tip diameters and qualify probes against the reference sphere.', sourceFile: 'UNIT-2-CH-6-STYLUS SELECTION AND CALIBRATION.pptx' },
          { no: '07', title: 'Geometry Measurements & Probing Point Distribution', unitTitle: 'Unit 2 · Chapter 7', duration: '30 min', state: 'coming-soon', summary: 'Minimum and recommended probing point distributions for planes, cylinders, and cones.', sourceFile: 'UNIT-2-CH-7-GEOMETRY MEASUREMENTS.pptx' },
          { no: '08', title: 'Feature Constructions in CMM Software', unitTitle: 'Unit 2 · Chapter 8', duration: '26 min', state: 'coming-soon', summary: 'Construct mid-planes, intersections, symmetry lines, and bolt-circle patterns.', sourceFile: 'UNIT-2-CH-8-FEATURE CONSTRUCTIONS.pptx' },
          { no: '09', title: 'Geometric Relations, Sizes & Tolerances on CMM', unitTitle: 'Unit 2 · Chapter 9', duration: '32 min', state: 'coming-soon', summary: 'Evaluate GD&T callouts, datums, and size limits inside CMM inspection software.', sourceFile: 'UNIT-2-CH-9-GEOMETRIC RELATIONS AND TOLERANCES.pptx' },
          { no: '10', title: 'CAD Models & Formats in CMM Software', unitTitle: 'Unit 2 · Chapter 10', duration: '28 min', state: 'coming-soon', summary: 'Import STEP/IGES CAD models, perform CAD-to-part alignment, and report deviations.', sourceFile: 'UNIT-2-CH-10-CAD IN CMM SOFTWARE.pptx' },
        ],
      },
    ],
  }),
  buildCourse({
    id: 'iso-9001-qms',
    courseCode: 'AGI-QMS-03',
    category: 'Quality Systems',
    categoryId: 'quality-inspection',
    categoryLabel: 'ISO 9001:2015 QMS',
    status: 'coming-soon',
    eyebrow: 'UNIT 3 / COMING SOON',
    title: 'ISO 9001:2015 Quality Management System',
    shortTitle: 'ISO 9001:2015 QMS',
    description:
      'Master quality management principles, PDCA & risk-based thinking, and Clauses 4 through 9 including measurement traceability and internal audits.',
    totalDuration: '3h 20m',
    tone: 'red',
    units: [
      {
        id: 'unit-3-iso9001',
        unitLabel: 'Unit 3',
        title: 'ISO 9001:2015 Quality Management System',
        description: '8 chapters covering Quality Management Principles, PDCA, and Clauses 4–9.',
        chapters: [
          { no: '01', title: 'ISO 9001:2015 Quality Management Principles', unitTitle: 'Unit 3 · Chapter 1', duration: '22 min', state: 'coming-soon', summary: 'Overview of the 7 quality management principles driving customer focus and continual improvement.', sourceFile: 'UNIT-3-CH-1-ISO 9001 2015 Quality Management Principles.pptx' },
          { no: '02', title: 'Process Approach, PDCA Cycle & Risk-Based Thinking', unitTitle: 'Unit 3 · Chapter 2', duration: '25 min', state: 'coming-soon', summary: 'Apply Plan-Do-Check-Act and risk-based thinking across manufacturing processes.', sourceFile: 'UNIT-3-CH-2-ISO 9001 2015 PDCA.pptx' },
          { no: '03', title: 'Context of the Organization (Clause 4)', unitTitle: 'Unit 3 · Chapter 3', duration: '24 min', state: 'coming-soon', summary: 'Define internal/external issues, interested parties, and QMS scope.', sourceFile: 'UNIT-3-CH-3-ISO 9001 2015 CONTEXT OF ORGNIZATION.pptx' },
          { no: '04', title: 'Leadership, Policy & Roles (Clause 5)', unitTitle: 'Unit 3 · Chapter 4', duration: '22 min', state: 'coming-soon', summary: 'Top management commitment, quality policy alignment, and organizational responsibilities.', sourceFile: 'UNIT-3-CH-4-ISO 9001 2015 LEADERSHIP.pptx' },
          { no: '05', title: 'Planning, Risks & Quality Objectives (Clause 6)', unitTitle: 'Unit 3 · Chapter 5', duration: '26 min', state: 'coming-soon', summary: 'Address risks and opportunities and establish measurable quality objectives.', sourceFile: 'UNIT-3-CH-5-ISO 9001 2015 PLANNING.pptx' },
          { no: '06', title: 'Support, Resources & Measurement Traceability (Clause 7)', unitTitle: 'Unit 3 · Chapter 6', duration: '28 min', state: 'coming-soon', summary: 'Manage monitoring and measuring resources, calibration traceability, and documented information.', sourceFile: 'UNIT-3-CH-6-ISO 9001 2015 SUPPORT.pptx' },
          { no: '07', title: 'Operation, Design & Production Control (Clause 8)', unitTitle: 'Unit 3 · Chapter 7', duration: '30 min', state: 'coming-soon', summary: 'Operational planning, supplier control, production release, and nonconforming outputs.', sourceFile: 'UNIT-3-CH-7-ISO 9001 2015 OPERATION.pptx' },
          { no: '08', title: 'Performance Evaluation, Internal Audit & Management Review (Clause 9)', unitTitle: 'Unit 3 · Chapter 8', duration: '28 min', state: 'coming-soon', summary: 'Monitoring, internal audit execution, and management review inputs/outputs.', sourceFile: 'UNIT-3-CH-8-ISO 9001 2015 PERFORMANCE EVALUTION.pptx' },
        ],
      },
    ],
  }),
  buildCourse({
    id: 'msa-grr',
    courseCode: 'AGI-MSA-05',
    category: 'MSA & GRR',
    categoryId: 'msa-grr',
    categoryLabel: 'MSA & Gage R&R',
    status: 'coming-soon',
    eyebrow: 'STANDALONE / COMING SOON',
    title: 'Measurement System Analysis (AIAG MSA 4th Ed.)',
    shortTitle: 'MSA & Gage R&R',
    description:
      'Evaluate measurement system repeatability, reproducibility, bias, linearity, and stability using AIAG MSA 4th Edition Gage R&R studies.',
    totalDuration: '1h 15m',
    tone: 'charcoal',
    units: [
      {
        id: 'unit-msa-standalone',
        unitLabel: 'Standalone',
        title: 'Measurement System Analysis (AIAG MSA 4th Ed.)',
        description: 'Comprehensive standalone module on Gage R&R and measurement variation.',
        chapters: [
          { no: '01', title: 'Measurement System Analysis (MSA) & Gage R&R', unitTitle: 'Standalone · Module 1', duration: '75 min', state: 'coming-soon', summary: 'Plan and interpret Repeatability & Reproducibility (GR&R), %Tolerance, and ndc metrics.', sourceFile: 'MSA & GRR.pptx' },
        ],
      },
    ],
  }),
];

export const catalogCourses: CourseDetail[] = [...courses, ...comingSoonCourses];

export const studentFeaturedTracks: CourseDetail[] = [
  ...courses,
  ...comingSoonCourses.filter((c) => c.id === 'cmm-operations' || c.id === 'iso-9001-qms'),
];

/* ── Helpers to look up a course ──────────────────────── */
export function getCourse(id: string) {
  return courses.find((c) => c.id === id);
}

export function getCatalogCourse(id: string) {
  return catalogCourses.find((c) => c.id === id);
}

/* ── Students ─────────────────────────────────────────── */

export const trainingBatches: TrainingBatch[] = [
  {
    id: 'BATCH-2026-Q4',
    label: 'Q4 GD&T Pilot Batch',
    schedule: 'Oct – Dec 2026',
    mode: 'Hybrid',
    centre: 'Pune Chinchwad Metrology Lab',
    capacity: 20,
    leadInstructor: 'Bhakti Deshmukh',
    status: 'active',
  },
  {
    id: 'BATCH-2026-Q3',
    label: 'Q3 GD&T Cohort',
    schedule: 'Jul – Sep 2026',
    mode: 'Self-Paced Online',
    centre: 'Online Self-Paced',
    capacity: 12,
    leadInstructor: 'Rajesh Kapoor',
    status: 'completed',
  },
];

export const defaultPolicySettings: AdminPolicySettings = {
  passPercentage: 80,
  maxQuizAttempts: 2,
  sequentialUnlock: true,
  standardBaseline: 'ASME Y14.5-2018 (R2024)',
  practicalRequired: true,
};

export const students: Student[] = [
  {
    id: 'arjun-mehta',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@accurategauging.com',
    role: 'Quality Inspector',
    avatar: 'AM',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-11-18',
    timeSpentMinutes: 235,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 56 },
    scores: { 'gdt-fundamentals': 88 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5] },
    chapterScores: { 1: 92, 2: 88, 3: 88, 4: 84, 5: 86 },
    quizAttempts: 5,
    practicalStatus: 'scheduled',
    certificateStatus: 'in_progress',
    lastActive: '2 hours ago',
    status: 'active',
    leaderboardPoints: 245,
    completionDays: null,
    loginDaysLast14: 10,
    weeklySessions: 4,
    consistencyScore: 76,
    firstAttemptPassRate: 78,
    projectedCertWindow: '3-4_weeks',
    activity: [
      { label: 'Completed Unit 1 Chapter 05: Orientation Tolerances', time: '2h ago', icon: 'lesson' },
      { label: 'Completed Unit 1 Chapter 04: Form Tolerances', time: '1d ago', icon: 'lesson' },
      { label: 'Scored 88% on Unit 1 Chapter 3 Quiz: Datum Reference Frame', time: '1d ago', icon: 'quiz' },
      { label: 'Enrolled in GD&T Fundamentals (Unit 1)', time: '3d ago', icon: 'enroll' },
    ],
  },
  {
    id: 'priya-sharma',
    name: 'Priya Sharma',
    email: 'priya.sharma@accurategauging.com',
    role: 'Metrology Engineer',
    avatar: 'PS',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-11-10',
    timeSpentMinutes: 310,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 78 },
    scores: { 'gdt-fundamentals': 94 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5, 6, 7] },
    chapterScores: { 1: 100, 2: 96, 3: 94, 4: 95, 5: 90, 6: 94, 7: 89 },
    quizAttempts: 7,
    practicalStatus: 'scheduled',
    certificateStatus: 'in_progress',
    lastActive: '30 min ago',
    status: 'active',
    leaderboardPoints: 410,
    completionDays: null,
    loginDaysLast14: 13,
    weeklySessions: 5,
    consistencyScore: 91,
    firstAttemptPassRate: 92,
    projectedCertWindow: '1-2_weeks',
    activity: [
      { label: 'Completed Unit 1 Chapter 07: Material Condition Modifiers', time: '30m ago', icon: 'lesson' },
      { label: 'Scored 94% on Unit 1 Chapter 6 Quiz: Location Tolerances', time: '2h ago', icon: 'quiz' },
      { label: 'Enrolled in GD&T Fundamentals (Unit 1)', time: '2d ago', icon: 'enroll' },
    ],
  },
  {
    id: 'ravi-kulkarni',
    name: 'Ravi Kulkarni',
    email: 'ravi.kulkarni@accurategauging.com',
    role: 'Production Technician',
    avatar: 'RK',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-11-14',
    timeSpentMinutes: 145,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 33 },
    scores: { 'gdt-fundamentals': 76 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3] },
    chapterScores: { 1: 80, 2: 76, 3: 72 },
    quizAttempts: 5,
    practicalStatus: 'pending',
    certificateStatus: 'in_progress',
    lastActive: '1 day ago',
    status: 'active',
    leaderboardPoints: 145,
    completionDays: null,
    loginDaysLast14: 8,
    weeklySessions: 3,
    consistencyScore: 58,
    firstAttemptPassRate: 67,
    projectedCertWindow: '3-4_weeks',
    activity: [
      { label: 'Completed Unit 1 Chapter 03: Datum Reference Frame & Datum Targets', time: '1d ago', icon: 'lesson' },
      { label: 'Scored 76% on Unit 1 Chapter 2 Quiz: GD&T Symbology', time: '2d ago', icon: 'quiz' },
      { label: 'Enrolled in GD&T Fundamentals (Unit 1)', time: '1w ago', icon: 'enroll' },
    ],
  },
  {
    id: 'sneha-patil',
    name: 'Sneha Patil',
    email: 'sneha.patil@accurategauging.com',
    role: 'Junior QA Analyst',
    avatar: 'SP',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-11-12',
    timeSpentMinutes: 95,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 22 },
    scores: { 'gdt-fundamentals': 65 },
    completedLessons: { 'gdt-fundamentals': [1, 2] },
    chapterScores: { 1: 70, 2: 60 },
    quizAttempts: 4,
    practicalStatus: 'pending',
    certificateStatus: 'in_progress',
    lastActive: '3 days ago',
    status: 'idle',
    leaderboardPoints: 80,
    completionDays: null,
    loginDaysLast14: 4,
    weeklySessions: 1,
    consistencyScore: 32,
    firstAttemptPassRate: 50,
    projectedCertWindow: 'at_risk',
    activity: [
      { label: 'Completed Unit 1 Chapter 02: GD&T Symbology & Modifying Symbols', time: '3d ago', icon: 'lesson' },
      { label: 'Scored 65% on Unit 1 Chapter 1 Quiz: Introduction to GD&T Standard', time: '5d ago', icon: 'quiz' },
      { label: 'Enrolled in GD&T Fundamentals (Unit 1)', time: '2w ago', icon: 'enroll' },
    ],
  },
  {
    id: 'rohan-deshmukh',
    name: 'Rohan Deshmukh',
    email: 'rohan.deshmukh@accurategauging.com',
    role: 'Incoming QC Lead',
    avatar: 'RD',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-11-02',
    timeSpentMinutes: 270,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 67 },
    scores: { 'gdt-fundamentals': 84 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5, 6] },
    chapterScores: { 1: 90, 2: 86, 3: 84, 4: 86, 5: 78, 6: 80 },
    quizAttempts: 7,
    practicalStatus: 'scheduled',
    certificateStatus: 'in_progress',
    lastActive: '5 hours ago',
    status: 'active',
    leaderboardPoints: 345,
    completionDays: null,
    loginDaysLast14: 11,
    weeklySessions: 4,
    consistencyScore: 82,
    firstAttemptPassRate: 83,
    projectedCertWindow: '1-2_weeks',
    activity: [
      { label: 'Completed Unit 1 Chapter 06: Location Tolerances', time: '5h ago', icon: 'lesson' },
      { label: 'Scored 78% on Chapter 5 Quiz: Orientation Tolerances', time: '2d ago', icon: 'quiz' },
      { label: 'Booked Practical Lab Slot: Pune Centre', time: '4d ago', icon: 'enroll' },
    ],
  },
  {
    id: 'pooja-kale',
    name: 'Pooja Kale',
    email: 'pooja.kale@accurategauging.com',
    role: 'QA Trainee Engineer',
    avatar: 'PK',
    batchId: 'BATCH-2026-Q4',
    enrolledAt: '2026-10-30',
    timeSpentMinutes: 335,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 89 },
    scores: { 'gdt-fundamentals': 86 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5, 6, 7, 8] },
    chapterScores: { 1: 92, 2: 90, 3: 88, 4: 86, 5: 80, 6: 84, 7: 82, 8: 86 },
    quizAttempts: 9,
    practicalStatus: 'verified',
    certificateStatus: 'pending_approval',
    lastActive: '6 hours ago',
    status: 'active',
    leaderboardPoints: 465,
    completionDays: 19,
    loginDaysLast14: 14,
    weeklySessions: 6,
    consistencyScore: 96,
    firstAttemptPassRate: 88,
    projectedCertWindow: '1-2_weeks',
    activity: [
      { label: 'Submitted Final GD&T Drawing Interpretation Rubric', time: '6h ago', icon: 'certificate' },
      { label: 'Completed Unit 1 Chapter 08: Runout Tolerances', time: '1d ago', icon: 'lesson' },
      { label: 'Scored 82% on Chapter 7 Quiz: MMC Modifiers', time: '2d ago', icon: 'quiz' },
    ],
  },
  {
    id: 'devika-rao',
    name: 'Devika Rao',
    email: 'devika.rao@accurategauging.com',
    role: 'Graduate Metrology Trainee',
    avatar: 'DR',
    batchId: 'BATCH-2026-Q3',
    enrolledAt: '2026-08-19',
    timeSpentMinutes: 390,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 89 },
    scores: { 'gdt-fundamentals': 94 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5, 6, 7, 8] },
    chapterScores: { 1: 100, 2: 96, 3: 94, 4: 96, 5: 90, 6: 94, 7: 90, 8: 94 },
    quizAttempts: 8,
    practicalStatus: 'verified',
    certificateStatus: 'issued',
    certificateId: 'ACQE-GDT-2026-0104',
    certificateIssuedAt: '2026-09-24',
    lastActive: '5 days ago',
    status: 'completed',
    leaderboardPoints: 540,
    completionDays: 14,
    loginDaysLast14: 12,
    weeklySessions: 6,
    consistencyScore: 92,
    firstAttemptPassRate: 100,
    projectedCertWindow: 'certified',
    activity: [
      { label: 'Issued Certificate ACQE-GDT-2026-0104', time: '2w ago', icon: 'certificate' },
      { label: 'Completed Unit 1 Chapter 08: Runout Tolerances', time: '3w ago', icon: 'lesson' },
      { label: 'Scored 90% on Chapter 7 Quiz: Modifiers', time: '3w ago', icon: 'quiz' },
    ],
  },
  {
    id: 'manish-deshpande',
    name: 'Manish Deshpande',
    email: 'manish.deshpande@accurategauging.com',
    role: 'Inspection Technician',
    avatar: 'MD',
    batchId: 'BATCH-2026-Q3',
    enrolledAt: '2026-08-25',
    timeSpentMinutes: 340,
    enrolledCourses: ['gdt-fundamentals'],
    progress: { 'gdt-fundamentals': 89 },
    scores: { 'gdt-fundamentals': 89 },
    completedLessons: { 'gdt-fundamentals': [1, 2, 3, 4, 5, 6, 7, 8] },
    chapterScores: { 1: 94, 2: 90, 3: 86, 4: 90, 5: 84, 6: 88, 7: 86, 8: 90 },
    quizAttempts: 9,
    practicalStatus: 'verified',
    certificateStatus: 'issued',
    certificateId: 'ACQE-GDT-2026-0105',
    certificateIssuedAt: '2026-10-03',
    lastActive: '1 week ago',
    status: 'completed',
    leaderboardPoints: 495,
    completionDays: 17,
    loginDaysLast14: 11,
    weeklySessions: 5,
    consistencyScore: 86,
    firstAttemptPassRate: 89,
    projectedCertWindow: 'certified',
    activity: [
      { label: 'Issued Certificate ACQE-GDT-2026-0105', time: '1w ago', icon: 'certificate' },
      { label: 'Completed Unit 1 Chapter 08: Runout Tolerances', time: '2w ago', icon: 'lesson' },
      { label: 'Scored 86% on Chapter 7 Quiz: MMC Modifiers', time: '2w ago', icon: 'quiz' },
    ],
  },
];

export const initialAuditLogs: AuditLogEntry[] = [
  {
    id: 'aud-106',
    timestamp: '2026-12-08 14:20 IST',
    code: 'PRACTICAL_VERIFIED',
    category: 'assessments',
    actor: 'Bhakti Deshmukh',
    target: 'Pooja Kale · BATCH-2026-Q4',
    details: 'Signed off practical drawing inspection rubric (86% theory avg). Eligible for certificate approval.',
    outcome: 'verified',
  },
  {
    id: 'aud-105',
    timestamp: '2026-12-08 11:05 IST',
    code: 'THRESHOLD_FLAG',
    category: 'assessments',
    actor: 'System Rubric',
    target: 'Sneha Patil · BATCH-2026-Q4',
    details: 'Chapter 02 Symbology quiz scored 60% (below 80% threshold). Instructor remediation queued.',
    outcome: 'flagged',
  },
  {
    id: 'aud-104',
    timestamp: '2026-12-07 17:40 IST',
    code: 'CERT_PENDING_QUEUE',
    category: 'certificates',
    actor: 'System Rubric',
    target: 'Pooja Kale · AGI-GDT-01',
    details: 'Completed released chapters 01–08 with 86% average and practical verification. Queued for signatory release.',
    outcome: 'updated',
  },
  {
    id: 'aud-103',
    timestamp: '2026-12-05 16:15 IST',
    code: 'CERT_ISSUED',
    category: 'certificates',
    actor: 'Rajesh Kapoor',
    target: 'Manish Deshpande · ACQE-GDT-2026-0105',
    details: 'Issued QR-verified completion certificate for AGI-GDT-01 (Rev 2026.1) under Accurate Academy.',
    outcome: 'verified',
  },
  {
    id: 'aud-102',
    timestamp: '2026-12-02 10:30 IST',
    code: 'STANDARD_BASELINE_LOCKED',
    category: 'policies',
    actor: 'Rajesh Kapoor',
    target: 'BATCH-2026-Q4 · AGI-GDT-01',
    details: 'Confirmed ASME Y14.5-2018 (R2024) as governing baseline with 80% quiz pass rule and 2 attempt cap.',
    outcome: 'verified',
  },
  {
    id: 'aud-101',
    timestamp: '2026-11-28 09:45 IST',
    code: 'COHORT_ENROLLED',
    category: 'enrollments',
    actor: 'Rajesh Kapoor',
    target: 'BATCH-2026-Q4 · 6 Students',
    details: 'Confirmed Q4 GD&T pilot batch enrollments for Unit 1.',
    outcome: 'verified',
  },
];

export function computeKpis(studentList: Student[]) {
  const totalEnrolled = studentList.length;
  const activeThisWeek = studentList.filter((s) => s.status === 'active').length;
  const avgCompletionRate =
    totalEnrolled > 0
      ? Math.round(
          studentList.reduce((sum, s) => sum + (s.progress['gdt-fundamentals'] ?? 0), 0) / totalEnrolled,
        )
      : 0;
  const avgScore =
    totalEnrolled > 0
      ? Math.round(
          studentList.reduce((sum, s) => sum + (s.scores['gdt-fundamentals'] ?? 0), 0) / totalEnrolled,
        )
      : 0;
  const certificatesIssued = studentList.filter((s) => s.certificateStatus === 'issued').length;
  const pendingApprovals = studentList.filter((s) => s.certificateStatus === 'pending_approval').length;

  return {
    totalEnrolled,
    activeThisWeek,
    avgCompletionRate,
    avgScore,
    certificatesIssued,
    pendingApprovals,
    coursesActive: courses.length,
  };
}

/* ── KPIs for executive dashboard ─────────────────────── */

export const kpis = computeKpis(students);

/* ── Default demo learner (first student) ─────────────── */
export const demoLearner = students[0];
