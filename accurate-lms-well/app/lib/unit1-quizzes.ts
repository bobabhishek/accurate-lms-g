'use client';

import { useEffect, useSyncExternalStore } from 'react';

// ─────────────────────────────────────────────────────────────
// Accurate Academy LMS — UNIT-01 GD&T Chapter Quiz Bank
// Source: Supporting docs/UNIT-01.docx (9 Chapters · 45 Questions)
// ─────────────────────────────────────────────────────────────

export type UnitQuizQuestion = {
  no: number;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
};

export type UnitQuizChapter = {
  chapter: number;
  code: string;
  title: string;
  shortTitle: string;
  topicFocus: string;
  linkedLessonHref?: string;
  questions: UnitQuizQuestion[];
};

export const PASS_PERCENTAGE = 80;

export type GateQuestionItem = {
  id: string;
  chapter: number;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
};

export type GatePassExam = {
  id: 'gate-1' | 'gate-2' | 'gate-3';
  number: number;
  title: string;
  subtitle: string;
  afterChapter: number;
  unlocksChapter: number | null;
  chapters: number[];
};

export const UNIT1_GATE_EXAMS: GatePassExam[] = [
  {
    id: 'gate-1',
    number: 1,
    title: 'Assessment 1: Foundations, Symbology & Datums',
    subtitle: 'Covers Chapters 01 to 03. Required to unlock Chapter 04.',
    afterChapter: 3,
    unlocksChapter: 4,
    chapters: [1, 2, 3],
  },
  {
    id: 'gate-2',
    number: 2,
    title: 'Assessment 2: Form, Orientation & Location Controls',
    subtitle: 'Covers Chapters 04 to 06. Required to unlock Chapter 07.',
    afterChapter: 6,
    unlocksChapter: 7,
    chapters: [4, 5, 6],
  },
  {
    id: 'gate-3',
    number: 3,
    title: 'Final Assessment: Modifiers, Runout & Profile Mastery',
    subtitle: 'Covers Chapters 07 to 09. Required to complete Unit 1 assessments.',
    afterChapter: 8,
    unlocksChapter: null,
    chapters: [7, 8, 9],
  },
];

export type Unit1SyllabusSection = {
  id: string;
  sectionLabel: string;
  title: string;
  chapters: number[];
  gateId: GatePassExam['id'];
};

export const UNIT1_SYLLABUS_SECTIONS: Unit1SyllabusSection[] = [
  {
    id: 'sec-1',
    sectionLabel: 'Section 1',
    title: 'Foundations, Symbology & Datum Reference Frames',
    chapters: [1, 2, 3],
    gateId: 'gate-1',
  },
  {
    id: 'sec-2',
    sectionLabel: 'Section 2',
    title: 'Form, Orientation & Location Tolerances',
    chapters: [4, 5, 6],
    gateId: 'gate-2',
  },
  {
    id: 'sec-3',
    sectionLabel: 'Section 3',
    title: 'Material Modifiers, Runout & Profile Controls',
    chapters: [7, 8, 9],
    gateId: 'gate-3',
  },
];

export function getGateExamById(id: string): GatePassExam | undefined {
  return UNIT1_GATE_EXAMS.find((g) => g.id === id);
}

export function getGateExamAfterChapter(chapterNo: number): GatePassExam | undefined {
  return UNIT1_GATE_EXAMS.find((g) => g.afterChapter === chapterNo);
}

export function getGateExamBlockingChapter(chapterNo: number): GatePassExam | undefined {
  return UNIT1_GATE_EXAMS.find(
    (g) => g.unlocksChapter !== null && chapterNo >= g.unlocksChapter,
  );
}

export const unit1Quizzes: UnitQuizChapter[] = [
  {
    chapter: 1,
    code: 'UNIT-1-CH-1-INTRODUCTION',
    title: 'Introduction to GD&T Standard',
    shortTitle: 'Introduction',
    topicFocus: 'Design intent, datums, bilateral tolerances, basic dimensions & standard temperature',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/01',
    questions: [
      {
        no: 1,
        prompt: 'What is the primary purpose of Geometric Dimensioning and Tolerancing (GD&T)?',
        options: [
          'To increase manufacturing costs',
          'To ensure assembly, functionality and interchangeability of components',
          'To specify manufacturing methods',
          'To eliminate all dimensional tolerances',
        ],
        answerIndex: 1,
        explanation:
          'GD&T communicates functional design intent so mating parts assemble reliably and remain interchangeable across production.',
      },
      {
        no: 2,
        prompt: 'Which of the following best defines a Datum?',
        options: [
          'An actual measured surface of a component',
          'The maximum permissible size of a component',
          'A theoretically exact point, axis, line, plane or combination thereof',
          'The difference between maximum and minimum limits',
        ],
        answerIndex: 2,
        explanation:
          'A datum is a theoretically exact geometric reference (point, axis, line, plane, or combination) from which measurements are established.',
      },
      {
        no: 3,
        prompt: 'Which of the following is the correct expression of bilateral tolerance in millimetres?',
        options: [
          '32 (+0.25 / −0.1)',
          '32 (+0.25 / −0.10)',
          '32 (+0.250 / −0.10)',
          '32 (+0.25 / −0.100)',
        ],
        answerIndex: 1,
        explanation:
          'Metric bilateral tolerances use matching decimal places on both the upper and lower deviations (e.g. +0.25 / −0.10).',
      },
      {
        no: 4,
        prompt: 'How is a Basic Dimension represented on an engineering drawing?',
        options: [
          'By enclosing the dimension in a circle',
          'By enclosing the dimension in parentheses',
          'By underlining the dimension',
          'By enclosing the dimension in a rectangle',
        ],
        answerIndex: 3,
        explanation:
          'Basic dimensions represent theoretically exact values and are enclosed inside a rectangular box.',
      },
      {
        no: 5,
        prompt: 'Unless otherwise specified, at what temperature are all dimensions and tolerances applicable?',
        options: ['20°C (68°F)', '25°C (77°F)', '30°C (86°F)', '15°C (59°F)'],
        answerIndex: 0,
        explanation:
          'The international standard reference temperature for dimensional metrology and drawing specifications is 20°C (68°F).',
      },
    ],
  },
  {
    chapter: 2,
    code: 'UNIT-1-CH-2-SYMBOLOGY',
    title: 'GD&T Symbology & Modifying Symbols',
    shortTitle: 'Symbology',
    topicFocus: 'Drawing notes, geometric symbols, MMC modifier, counterbore & countersink callouts',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/02',
    questions: [
      {
        no: 1,
        prompt: 'When should notes be used to supplement geometric symbols on an engineering drawing?',
        options: [
          'When the drawing contains only basic dimensions',
          'When all geometric requirements are clearly conveyed by symbols',
          'When geometric requirements cannot be completely conveyed by symbols',
          'When no tolerances are required',
        ],
        answerIndex: 2,
        explanation:
          'Supplementary notes are used only when standardized GD&T symbols alone cannot fully express a geometric requirement.',
      },
      {
        no: 2,
        prompt: 'Which geometric characteristic is represented by the symbol ⊥?',
        options: ['Parallelism', 'Perpendicularity', 'Angularity', 'Straightness'],
        answerIndex: 1,
        explanation:
          'The ⊥ symbol denotes Perpendicularity, controlling a feature oriented at 90° to a datum.',
      },
      {
        no: 3,
        prompt: 'What does the modifying symbol Ⓜ represent when applied to a tolerance value?',
        options: [
          'Minimum Material Condition',
          'Maximum Material Boundary',
          'Least Material Condition',
          'Maximum Material Condition',
        ],
        answerIndex: 3,
        explanation:
          'When applied to a feature-of-size tolerance, Ⓜ denotes Maximum Material Condition (MMC).',
      },
      {
        no: 4,
        prompt: 'Which of the following symbols represents a Counterbore?',
        options: ['⌴', '⌵', 'Ø', '↧'],
        answerIndex: 0,
        explanation:
          '⌴ denotes a flat-bottomed Counterbore (or spotface), whereas ⌵ denotes Countersink, Ø denotes Diameter, and ↧ denotes Depth.',
      },
      {
        no: 5,
        prompt: 'In the countersink specification ⌵ Ø10 × 90°, what does 90° represent?',
        options: [
          'The depth of the hole',
          'The orientation of the hole axis',
          'The included angle of the countersink',
          'The angular tolerance of the hole',
        ],
        answerIndex: 2,
        explanation:
          'In ⌵ Ø10 × 90°, Ø10 specifies the countersink diameter at the surface and 90° specifies its included cone angle.',
      },
    ],
  },
  {
    chapter: 3,
    code: 'UNIT-1-CH-3-DATUM',
    title: 'Datum Reference Frame & Datum Targets',
    shortTitle: 'Datum',
    topicFocus: '6 degrees of freedom, 3-2-1 precedence, common datums & datum targets',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/03',
    questions: [
      {
        no: 1,
        prompt: 'What are the six degrees of freedom of a rigid component?',
        options: [
          'Six translational movements',
          'Three translational and three rotational movements',
          'Six rotational movements',
          'Four translational and two rotational movements',
        ],
        answerIndex: 1,
        explanation:
          'A rigid body in 3D space has 3 translational (X, Y, Z) and 3 rotational (u, v, w) degrees of freedom.',
      },
      {
        no: 2,
        prompt: 'In a three-plane Datum Reference Frame, how many degrees of freedom are constrained by the primary datum plane?',
        options: ['One', 'Two', 'Three', 'Six'],
        answerIndex: 2,
        explanation:
          'The primary datum plane (minimum 3 contact points) constrains 3 degrees of freedom: 1 translation and 2 rotations.',
      },
      {
        no: 3,
        prompt: 'How is the order of datum precedence indicated in a Feature Control Frame?',
        options: [
          'From left to right',
          'From right to left',
          'In alphabetical order only',
          'According to the size of the datum feature',
        ],
        answerIndex: 0,
        explanation:
          'Datum precedence is always read from left to right (Primary, then Secondary, then Tertiary) regardless of datum letters.',
      },
      {
        no: 4,
        prompt: 'How are two datum features represented when they are used to establish a single common datum?',
        options: [
          'By placing them in separate compartments',
          'By separating them with a comma',
          'By enclosing them in parentheses',
          'By separating them with a dash in the same compartment',
        ],
        answerIndex: 3,
        explanation:
          'Two co-equal features forming one datum (such as two coaxial bores) are separated by a dash inside a single compartment, e.g. A-B.',
      },
      {
        no: 5,
        prompt: 'When should datum targets be used to establish a Datum Reference Frame?',
        options: [
          'When all component surfaces are perfectly flat',
          'When the entire surface cannot be effectively used to establish a datum',
          'When dimensional tolerances are not specified',
          'When the component has no geometric features',
        ],
        answerIndex: 1,
        explanation:
          'Datum targets (points, lines, or areas) are used on rough castings, forgings, weldments, or curved surfaces where full-surface contact is impractical.',
      },
    ],
  },
  {
    chapter: 4,
    code: 'UNIT-1-CH-4-FORM TOLERANCES',
    title: 'Form Tolerances (Straightness, Flatness, Circularity, Cylindricity)',
    shortTitle: 'Form Tolerances',
    topicFocus: 'Straightness, flatness, circularity, cylindricity & independent tolerance zones',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/04',
    questions: [
      {
        no: 1,
        prompt: 'Which of the following geometric characteristics belong to the Form Tolerance category?',
        options: [
          'Parallelism, Perpendicularity, Angularity and Position',
          'Straightness, Flatness, Circularity and Cylindricity',
          'Circular Runout, Total Runout, Position and Flatness',
          'Profile of a Line, Profile of a Surface, Angularity and Straightness',
        ],
        answerIndex: 1,
        explanation:
          'The four Form tolerances are Straightness, Flatness, Circularity (Roundness), and Cylindricity.',
      },
      {
        no: 2,
        prompt: 'Which of the following statements is correct regarding datum requirements for form tolerances?',
        options: [
          'All form tolerances require a primary datum',
          'Form tolerances require at least two datums',
          'Only straightness requires a datum',
          'Form tolerances do not require a datum reference',
        ],
        answerIndex: 3,
        explanation:
          'Form tolerances control an individual feature’s shape in isolation and never reference a datum.',
      },
      {
        no: 3,
        prompt: 'When should form tolerances be specified?',
        options: [
          "When size tolerances do not provide sufficient control of the feature's form",
          'Only when a datum reference is available',
          'Only when the component is cylindrical',
          'When manufacturing methods are not specified',
        ],
        answerIndex: 0,
        explanation:
          'Under Rule #1 (Envelope Principle), size limits already bound form; form tolerances are added when tighter shape control is needed.',
      },
      {
        no: 4,
        prompt: 'What is the shape of the tolerance zone for the straightness of an individual surface line element?',
        options: [
          'Two concentric circles',
          'Two parallel planes',
          'Two parallel straight lines',
          'Two concentric cylinders',
        ],
        answerIndex: 2,
        explanation:
          'Surface-element straightness is evaluated in 2D cross-sections between two parallel straight lines spaced by the tolerance value.',
      },
      {
        no: 5,
        prompt: "If the straightness tolerance of a cylindrical feature's derived median line is specified as Ø0.04 mm, what does it indicate?",
        options: [
          'The radius of the component must be 0.04 mm',
          'The derived median line must lie within a cylindrical tolerance zone of diameter 0.04 mm',
          'The component diameter must be 0.04 mm',
          'The surface must lie between two parallel planes 0.04 mm apart',
        ],
        answerIndex: 1,
        explanation:
          'Preceding straightness with Ø applies it to the derived median line (axis), establishing a Ø0.04 mm cylindrical tolerance zone.',
      },
    ],
  },
  {
    chapter: 5,
    code: 'UNIT-1-CH-5-ORIENTATION TOLERANCES',
    title: 'Orientation Tolerances (Angularity, Parallelism, Perpendicularity)',
    shortTitle: 'Orientation',
    topicFocus: 'Angularity, parallelism, perpendicularity & relational tolerance zones',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/05',
    questions: [
      {
        no: 1,
        prompt: 'Which of the following geometric characteristics belong to the Orientation Tolerance category?',
        options: [
          'Straightness, Flatness and Circularity',
          'Position, Circular Runout and Total Runout',
          'Angularity, Parallelism and Perpendicularity',
          'Cylindricity, Flatness and Angularity',
        ],
        answerIndex: 2,
        explanation:
          'The three Orientation tolerances are Angularity, Parallelism, and Perpendicularity—each requiring at least one datum.',
      },
      {
        no: 2,
        prompt: 'Which of the following is NOT controlled by an orientation tolerance?',
        options: [
          'Location of a feature',
          'Angular relationship of a feature',
          'Orientation of a surface',
          'Orientation of an axis',
        ],
        answerIndex: 0,
        explanation:
          'Orientation tolerances control angular attitude (0°, 90°, or basic angle) relative to datums, but do not fix feature location.',
      },
      {
        no: 3,
        prompt: 'If a surface has an angularity tolerance of 0.4 mm at a basic angle of 30° relative to datum A, what does it indicate?',
        options: [
          'The surface must be within an angular tolerance of ±0.4°',
          'The surface must be perpendicular to datum A',
          'The surface must be parallel to datum A',
          'The surface must lie between two parallel planes 0.4 mm apart, inclined at 30° to datum A',
        ],
        answerIndex: 3,
        explanation:
          'Angularity establishes a linear zone of two parallel planes 0.4 mm apart oriented at the exact basic angle of 30° to datum A.',
      },
      {
        no: 4,
        prompt: 'What does a parallelism tolerance of Ø0.2 mm relative to datum axis A indicate?',
        options: [
          'The feature must have a diameter of 0.2 mm',
          'The feature axis must lie within a cylindrical tolerance zone of diameter 0.2 mm, parallel to datum axis A',
          'The feature axis must be perpendicular to datum axis A',
          'The distance between the two axes must be 0.2 mm',
        ],
        answerIndex: 1,
        explanation:
          'With Ø before 0.2 mm, the controlled feature axis must fall inside a Ø0.2 mm cylinder parallel to datum axis A.',
      },
      {
        no: 5,
        prompt: 'What is the shape of the perpendicularity tolerance zone when the tolerance value is preceded by the diameter symbol (Ø)?',
        options: [
          'Two concentric circles',
          'Two parallel lines',
          'A cylindrical tolerance zone',
          'A spherical tolerance zone',
        ],
        answerIndex: 2,
        explanation:
          'Adding Ø defines a 3D cylindrical tolerance zone perpendicular to the referenced datum plane.',
      },
    ],
  },
  {
    chapter: 6,
    code: 'UNIT-1-CH-6-LOCATION TOLERANCES',
    title: 'Location Tolerances (Position, Concentricity, Symmetry)',
    shortTitle: 'Location',
    topicFocus: 'True position, concentricity, symmetry & basic-dimension coordinate zones',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/06',
    questions: [
      {
        no: 1,
        prompt: 'What is the primary purpose of location tolerances in GD&T?',
        options: [
          'To control the surface roughness of a component',
          'To control the location and centre distances of features relative to specified references',
          'To control only the size of a component',
          'To control the material hardness of a component',
        ],
        answerIndex: 1,
        explanation:
          'Location tolerances (Position, Concentricity, Symmetry) establish where features lie relative to datums and one another.',
      },
      {
        no: 2,
        prompt: 'Which type of dimension is used to establish the true position of a feature?',
        options: [
          'Reference Dimension',
          'Bilateral Dimension',
          'Limit Dimension',
          'Basic Dimension',
        ],
        answerIndex: 3,
        explanation:
          'True position is defined using boxed Basic Dimensions from the referenced datums; all allowable variation comes from the Feature Control Frame.',
      },
      {
        no: 3,
        prompt: 'What is the shape of the position tolerance zone when the tolerance value is preceded by the diameter symbol (Ø)?',
        options: [
          'Cylindrical tolerance zone',
          'Two parallel planes',
          'Two parallel lines',
          'Rectangular tolerance zone',
        ],
        answerIndex: 0,
        explanation:
          'A Ø prefix produces a circular/cylindrical tolerance zone centered at true position, avoiding corner penalties of rectangular zones.',
      },
      {
        no: 4,
        prompt: 'According to the chapter, how is the cylindrical tolerance zone for concentricity related to the datum axis?',
        options: [
          'It is perpendicular to the datum axis',
          'It is inclined at 45° to the datum axis',
          'Its axis coincides with the datum axis',
          'Its axis is offset from the datum axis',
        ],
        answerIndex: 2,
        explanation:
          'Concentricity controls the alignment of median points around a cylindrical zone whose axis coincides directly with the datum axis.',
      },
      {
        no: 5,
        prompt: 'If a symmetry tolerance of 0.08 mm is specified relative to common datum A-B, what does it indicate?',
        options: [
          'The feature must have a width of 0.08 mm',
          'The actual median surface must lie between two parallel planes 0.08 mm apart, symmetrically disposed about the common datum plane A-B',
          'The feature must lie within a cylindrical tolerance zone of diameter 0.08 mm',
          'The feature must be inclined at 0.08° to the datum plane',
        ],
        answerIndex: 1,
        explanation:
          'Symmetry bounds the derived median points/surface between two parallel planes 0.08 mm apart centered on datum plane A-B.',
      },
    ],
  },
  {
    chapter: 7,
    code: 'UNIT-1-CH-7-MODIFIERS',
    title: 'Material Condition Modifiers (MMC, LMC & Bonus Tolerance)',
    shortTitle: 'Modifiers',
    topicFocus: 'RFS, MMC/LMC sizes, bonus tolerance math, Free State (Ⓕ) & Projected Zone (Ⓟ)',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/07',
    questions: [
      {
        no: 1,
        prompt: 'What happens to the specified geometric tolerance under the Regardless of Feature Size (RFS) condition?',
        options: [
          'It increases with the actual feature size',
          'It decreases with the actual feature size',
          'It remains unchanged regardless of the actual feature size',
          'It becomes equal to the size tolerance',
        ],
        answerIndex: 2,
        explanation:
          'Under RFS (the default in ASME Y14.5 when no modifier is shown), no bonus tolerance is gained as feature size varies.',
      },
      {
        no: 2,
        prompt: 'A hole has a nominal diameter of 14.25 mm with a tolerance of +0.25/0 mm. What are its MMC and LMC sizes?',
        options: [
          'MMC = 14.25 mm, LMC = 14.50 mm',
          'MMC = 14.50 mm, LMC = 14.25 mm',
          'MMC = 14.00 mm, LMC = 14.25 mm',
          'MMC = 14.50 mm, LMC = 14.75 mm',
        ],
        answerIndex: 0,
        explanation:
          'For an internal feature (hole), the smallest diameter (14.25 mm) leaves maximum material (MMC), while the largest diameter (14.50 mm) is LMC.',
      },
      {
        no: 3,
        prompt: 'A hole has an MMC size of 14 mm, an actual diameter of 14.4 mm and a specified position tolerance of Ø0.4 mm at MMC. What is the total permissible position tolerance?',
        options: ['0.2 mm', '0.4 mm', '0.6 mm', '0.8 mm'],
        answerIndex: 3,
        explanation:
          'Bonus tolerance = |14.4 − 14.0| = 0.4 mm. Total permissible position tolerance = 0.4 mm + 0.4 mm = 0.8 mm.',
      },
      {
        no: 4,
        prompt: 'What does the Free State modifier (Ⓕ) indicate in GD&T?',
        options: [
          'The component must be inspected under maximum external force',
          'The component must be inspected without externally applied forces other than gravity',
          'The component must be inspected under maximum material condition',
          'The component must be restrained during inspection',
        ],
        answerIndex: 1,
        explanation:
          'Ⓕ applies to non-rigid parts and specifies inspection in the free state, with no clamping forces beyond gravity.',
      },
      {
        no: 5,
        prompt: 'What is the primary purpose of using the Projected Tolerance Zone modifier (Ⓟ)?',
        options: [
          'To increase the dimensional tolerance of a component',
          'To control the surface roughness of threaded holes',
          'To prevent interference between fasteners and mating components during assembly',
          'To eliminate the requirement for datum references',
        ],
        answerIndex: 2,
        explanation:
          'Ⓟ projects the tolerance zone outside the part (above a threaded or press-fit hole) so protruding studs or bolts will not interfere at assembly.',
      },
    ],
  },
  {
    chapter: 8,
    code: 'UNIT-1-CH-8-RUNOUT TOLERANCES',
    title: 'Runout Tolerances (Circular & Total Runout)',
    shortTitle: 'Runout',
    topicFocus: 'Circular vs total runout, datum axis selection & 360° TIR inspection',
    linkedLessonHref: '/courses/gdt-fundamentals/lesson/08',
    questions: [
      {
        no: 1,
        prompt: 'Which of the following are the two types of runout tolerances in GD&T?',
        options: [
          'Straightness and Circularity',
          'Circular Runout and Total Runout',
          'Concentricity and Symmetry',
          'Parallelism and Perpendicularity',
        ],
        answerIndex: 1,
        explanation:
          'Runout tolerances consist of Circular Runout (↗) and Total Runout (⇗).',
      },
      {
        no: 2,
        prompt: 'Which of the following can be used to establish a datum axis for runout tolerance?',
        options: [
          'Any randomly selected point on the component',
          'A surface with maximum roughness',
          'A cylindrical feature of insufficient length',
          'A cylindrical datum feature of sufficient length',
        ],
        answerIndex: 3,
        explanation:
          'Runout requires a stable rotational datum axis, typically established from a cylindrical datum feature of sufficient length (or two coaxial features).',
      },
      {
        no: 3,
        prompt: 'How is the tolerance zone applied in Circular Runout?',
        options: [
          'Independently to each circular cross-section of the surface',
          'Simultaneously to the entire surface',
          'Only to the centre point of the component',
          'Only to the datum feature',
        ],
        answerIndex: 0,
        explanation:
          'Circular runout evaluates each individual circular element independently over one 360° rotation around the datum axis.',
      },
      {
        no: 4,
        prompt: 'What does Total Runout tolerance control?',
        options: [
          'Only the diameter of the cylindrical feature',
          'Only a single circular cross-section',
          'All circular and profile elements of the considered surface simultaneously',
          'Only the length of the component',
        ],
        answerIndex: 2,
        explanation:
          'Total runout scans across the entire surface length simultaneously, controlling circularity, cylindricity, straightness, taper, and coaxiality together.',
      },
      {
        no: 5,
        prompt: 'If a planar surface has a Total Runout tolerance of 0.2 mm relative to datum axis A, what does it indicate?',
        options: [
          'The surface must lie within two concentric cylinders 0.2 mm apart',
          'All surface elements must lie between two parallel planes 0.2 mm apart, perpendicular to datum axis A',
          'The surface must have a thickness of 0.2 mm',
          'The surface must be inclined at 0.2° to datum axis A',
        ],
        answerIndex: 1,
        explanation:
          'On a face perpendicular to datum axis A, Total Runout controls both flatness and perpendicularity between two parallel planes 0.2 mm apart.',
      },
    ],
  },
  {
    chapter: 9,
    code: 'UNIT-1-CH-9-PROFILE TOLERANCES',
    title: 'Profile Tolerances (Profile of a Line & Surface)',
    shortTitle: 'Profile',
    topicFocus: 'Profile of a line vs surface, bilateral equal/unequal (Ⓤ) & All Over zones',
    questions: [
      {
        no: 1,
        prompt: 'Which of the following are the two types of profile tolerances in GD&T?',
        options: [
          'Circular Profile and Total Profile',
          'Linear Profile and Angular Profile',
          'Profile of a Line and Profile of a Surface',
          'Uniform Profile and Circular Profile',
        ],
        answerIndex: 2,
        explanation:
          'The two profile controls are Profile of a Line (⌒, 2D cross-sections) and Profile of a Surface (⌓, 3D boundary).',
      },
      {
        no: 2,
        prompt: 'What is the nature of the tolerance zone established by Profile of a Surface?',
        options: [
          'Three-dimensional tolerance zone',
          'Two-dimensional tolerance zone',
          'Single straight line',
          'Single reference point',
        ],
        answerIndex: 0,
        explanation:
          'Profile of a Surface establishes a 3D volumetric zone extending across the entire specified surface area.',
      },
      {
        no: 3,
        prompt: 'Unless otherwise specified, how is a profile tolerance zone distributed relative to the true profile?',
        options: [
          'Entirely outside the true profile',
          'Entirely inside the true profile',
          'Unequally distributed on both sides',
          'Uniformly and equally distributed on both sides of the true profile',
        ],
        answerIndex: 3,
        explanation:
          'By default, profile tolerances are symmetrically (equally) bilateral—half outside and half inside the true profile.',
      },
      {
        no: 4,
        prompt: 'A profile tolerance is specified as 0.3 Ⓤ 0.1 mm. How is the tolerance distributed relative to the true profile?',
        options: [
          '0.15 mm outside and 0.15 mm inside',
          '0.1 mm outside and 0.2 mm inside',
          '0.2 mm outside and 0.1 mm inside',
          '0.3 mm outside and 0.1 mm inside',
        ],
        answerIndex: 1,
        explanation:
          'In 0.3 Ⓤ 0.1 mm, 0.3 mm is the total zone width and 0.1 mm is the material added outside the true profile, leaving 0.3 − 0.1 = 0.2 mm inside.',
      },
      {
        no: 5,
        prompt: 'What does the “All Over” specification indicate in profile tolerancing?',
        options: [
          'The tolerance applies only to a single cross-section',
          'The tolerance applies only to cylindrical surfaces',
          'The tolerance applies to the entire three-dimensional profile of the component',
          'The tolerance applies only between two specified points',
        ],
        answerIndex: 2,
        explanation:
          'The double-circle “All Over” symbol applies the profile tolerance across all external/entire 3D surfaces of the part.',
      },
    ],
  },
];

export function getUnit1Chapter(chapterNumber: number): UnitQuizChapter {
  return unit1Quizzes.find((c) => c.chapter === chapterNumber) ?? unit1Quizzes[0];
}

/* ── Persistent Quiz Progress Store (SSR-safe via useSyncExternalStore) ── */

const STORAGE_KEY = 'acqe-unit1-quiz-progress-v1';

export type ChapterAttempt = {
  selected: Record<number, number>;
  checked: Record<number, boolean>;
};

export type Unit1QuizProgress = Record<number, ChapterAttempt>;

const EMPTY_PROGRESS: Unit1QuizProgress = {};
let cachedProgress: Unit1QuizProgress = EMPTY_PROGRESS;
let storageInitialized = false;
const progressListeners = new Set<() => void>();

function notifyProgress() {
  progressListeners.forEach((listener) => listener());
}

function hydrateProgressFromStorage() {
  if (storageInitialized || typeof window === 'undefined') return;
  storageInitialized = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Unit1QuizProgress;
      if (parsed && typeof parsed === 'object') {
        cachedProgress = parsed;
      }
    }
  } catch {
    cachedProgress = EMPTY_PROGRESS;
  }
}

function persistProgress(next: Unit1QuizProgress) {
  cachedProgress = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  notifyProgress();
}

function subscribeProgress(listener: () => void) {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}

function getProgressSnapshot(): Unit1QuizProgress {
  return cachedProgress;
}

function getProgressServerSnapshot(): Unit1QuizProgress {
  return EMPTY_PROGRESS;
}

export function getChapterScoreSummary(
  chapter: UnitQuizChapter,
  attempt?: ChapterAttempt,
  passPercentage: number = PASS_PERCENTAGE,
) {
  const total = chapter.questions.length;
  let answeredCount = 0;
  let checkedCount = 0;
  let correctCount = 0;

  for (const q of chapter.questions) {
    const picked = attempt?.selected?.[q.no];
    if (typeof picked === 'number') answeredCount += 1;
    if (attempt?.checked?.[q.no]) {
      checkedCount += 1;
      if (picked === q.answerIndex) correctCount += 1;
    }
  }

  const allChecked = checkedCount === total;
  const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = allChecked && pct >= passPercentage;

  return {
    total,
    answeredCount,
    checkedCount,
    correctCount,
    allChecked,
    pct,
    passed,
  };
}

/**
 * Seeded PRNG (Mulberry32) used solely to reshuffle question order across gate retries.
 * A/B/C/D options and answerIndex are never reordered.
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleQuestionsKeepOptions(
  questions: GateQuestionItem[],
  seed: number,
): GateQuestionItem[] {
  if (seed <= 0) {
    return [...questions];
  }
  const copy = [...questions];
  const rand = mulberry32(seed * 2654435761 + 17);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getGateQuestions(
  exam: GatePassExam,
  attemptSeed = 0,
): GateQuestionItem[] {
  const base: GateQuestionItem[] = [];
  for (const chNum of exam.chapters) {
    const chapter = unit1Quizzes.find((c) => c.chapter === chNum);
    if (!chapter) continue;
    for (const q of chapter.questions) {
      base.push({
        id: `ch${chNum}-q${q.no}`,
        chapter: chNum,
        prompt: q.prompt,
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
      });
    }
  }
  return shuffleQuestionsKeepOptions(base, attemptSeed);
}

export function getGateScoreSummary(
  questions: GateQuestionItem[],
  selected: Record<string, number>,
  submitted: boolean,
  passPercentage: number = PASS_PERCENTAGE,
) {
  const total = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  for (const q of questions) {
    const picked = selected[q.id];
    if (typeof picked === 'number') {
      answeredCount += 1;
      if (picked === q.answerIndex) {
        correctCount += 1;
      }
    }
  }

  const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const passed = submitted && pct >= passPercentage;

  return {
    total,
    answeredCount,
    correctCount,
    pct,
    passed,
  };
}

export function useUnit1QuizProgress() {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getProgressServerSnapshot,
  );

  useEffect(() => {
    hydrateProgressFromStorage();
    notifyProgress();
  }, []);

  const selectOption = (chapterNumber: number, questionNo: number, optionIndex: number) => {
    const prevChapter = cachedProgress[chapterNumber] ?? { selected: {}, checked: {} };
    if (prevChapter.checked[questionNo]) return;
    persistProgress({
      ...cachedProgress,
      [chapterNumber]: {
        ...prevChapter,
        selected: { ...prevChapter.selected, [questionNo]: optionIndex },
      },
    });
  };

  const checkQuestion = (chapterNumber: number, questionNo: number) => {
    const prevChapter = cachedProgress[chapterNumber] ?? { selected: {}, checked: {} };
    if (typeof prevChapter.selected[questionNo] !== 'number') return;
    persistProgress({
      ...cachedProgress,
      [chapterNumber]: {
        ...prevChapter,
        checked: { ...prevChapter.checked, [questionNo]: true },
      },
    });
  };

  const checkAllAnswered = (chapterNumber: number) => {
    const prevChapter = cachedProgress[chapterNumber] ?? { selected: {}, checked: {} };
    const nextChecked = { ...prevChapter.checked };
    let changed = false;
    for (const [qNoStr, optIdx] of Object.entries(prevChapter.selected)) {
      const qNo = Number(qNoStr);
      if (typeof optIdx === 'number' && !nextChecked[qNo]) {
        nextChecked[qNo] = true;
        changed = true;
      }
    }
    if (!changed) return;
    persistProgress({
      ...cachedProgress,
      [chapterNumber]: {
        ...prevChapter,
        checked: nextChecked,
      },
    });
  };

  const resetChapter = (chapterNumber: number) => {
    const next = { ...cachedProgress };
    delete next[chapterNumber];
    persistProgress(next);
  };

  return {
    progress,
    selectOption,
    checkQuestion,
    checkAllAnswered,
    resetChapter,
  };
}

