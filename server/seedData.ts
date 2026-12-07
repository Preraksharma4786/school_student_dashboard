export interface SeedSubject {
  name: string;
  code: string;
  color: string;
  max_default_marks: number;
  sort_order: number;
}

export const DEFAULT_SUBJECTS: SeedSubject[] = [
  { name: 'Mathematics', code: 'MATH-041', color: '#1d4ed8', max_default_marks: 25, sort_order: 1 },
  { name: 'Science', code: 'SCI-086', color: '#0f766e', max_default_marks: 25, sort_order: 2 },
  { name: 'Social Science', code: 'SST-087', color: '#b45309', max_default_marks: 25, sort_order: 3 },
  { name: 'English', code: 'ENG-184', color: '#7c3aed', max_default_marks: 25, sort_order: 4 },
  { name: 'Hindi / Second Language', code: 'HIN-002', color: '#be123c', max_default_marks: 25, sort_order: 5 },
];

export const SAMPLE_STUDENTS = [
  {
    name: 'Aarav Sharma',
    roll_no: 'H10-01',
    target_score: 92,
    notes: 'Strong in numericals; needs step-wise presentation in Geometry proofs and case-based Science questions.',
  },
  {
    name: 'Diya Nair',
    roll_no: 'H10-02',
    target_score: 95,
    notes: 'Consistent top performer; occasionally loses 1-2 marks in Social Science map/source-based questions.',
  },
  {
    name: 'Rohan Verma',
    roll_no: 'H10-03',
    target_score: 80,
    notes: 'Hostel evening study focus needed on Quadratic Equations word problems and Carbon Compounds.',
  },
  {
    name: 'Ananya Kulkarni',
    roll_no: 'H10-04',
    target_score: 88,
    notes: 'Good conceptual grasp in Science; rushes through MCQ assertions and loses marks on sign errors.',
  },
  {
    name: 'Kabir Patel',
    roll_no: 'H10-05',
    target_score: 75,
    notes: 'High-priority remediation: struggling with Trigonometry identities, Electricity numericals, and time management.',
  },
  {
    name: 'Meera Iyer',
    roll_no: 'H10-06',
    target_score: 90,
    notes: 'Strong language skills; needs structured revision in Nationalism in India and Heredity diagrams.',
  },
];

export const SAMPLE_PAPERS = [
  {
    title: 'Daily Practice Paper — Quadratic Equations & Word Problems',
    subjectName: 'Mathematics',
    daysAgo: 8,
    topic: 'Quadratic Equations (Ch. 4)',
    max_marks: 25,
    question_text: `CLASS 10 BOARD HOSTEL DAILY TEST — MATHEMATICS (25 Marks | 45 Mins)
Topic: Quadratic Equations (NCERT Ch. 4 + Exemplar)

Section A (1 Mark x 5 = 5 Marks)
1. Find the discriminant of 3x^2 - 2x + 1/3 = 0 and state the nature of roots.
2. If one root of 2x^2 + kx - 6 = 0 is 2, find k.
3. State the condition for equal real roots of ax^2 + bx + c = 0.
4. Solve x^2 - 9x + 20 = 0 by factorization.
5. Check whether (x - 2)^2 + 1 = 2x - 3 is a quadratic equation.

Section B (2 Marks x 3 = 6 Marks)
6. Find two consecutive positive integers, sum of whose squares is 365.
7. Find the values of k for kx(x - 2) + 6 = 0 so that it has two equal roots.
8. Solve 1/(x+4) - 1/(x-7) = 11/30, x != -4, 7.

Section C (3 Marks x 2 = 6 Marks)
9. A train travels 360 km at a uniform speed. If the speed had been 5 km/h more, it would have taken 1 hour less. Find the original speed.
10. The altitude of a right triangle is 7 cm less than its base. If hypotenuse is 13 cm, find the other two sides.

Section D — Case Study / Long Answer (4 Marks x 2 = 8 Marks)
11. Two water taps together can fill a tank in 9 3/8 hours. The tap of larger diameter takes 10 hours less than the smaller one to fill the tank separately. Find the time in which each tap can separately fill the tank.
12. Motor boat speed problem: speed in still water is 18 km/h; takes 1 hour more to go 24 km upstream than to return downstream. Find speed of stream.`,
  },
  {
    title: 'Daily Test — Electricity & Ohm’s Law Numericals',
    subjectName: 'Science',
    daysAgo: 6,
    topic: 'Electricity (Physics Ch. 11)',
    max_marks: 25,
    question_text: `CLASS 10 BOARD HOSTEL DAILY TEST — SCIENCE / PHYSICS (25 Marks | 45 Mins)
Topic: Electricity (Ohm's Law, Series/Parallel Resistors, Heating Effect)

Section A — MCQs & Assertion-Reasoning (1 Mark x 5 = 5 Marks)
1. Define 1 Volt and write the SI unit of resistivity.
2. How does resistance change when length is doubled and area halved?
3. Assertion (A): Tungsten is used in electric bulb filaments. Reason (R): Tungsten has high melting point and low resistivity.
4. Draw the circuit symbol for a rheostat and ammeter.
5. Which consumes more power in parallel: 40W or 60W bulb?

Section B (2 Marks x 3 = 6 Marks)
6. Calculate the number of electrons constituting 1 Coulomb of charge.
7. A wire of resistance 12 ohm is bent in the form of a closed circle. Find effective resistance across two diametrically opposite points.
8. Why are alloys used in electrical heating devices rather than pure metals?

Section C (3 Marks x 2 = 6 Marks)
9. Three resistors 5 ohm, 10 ohm, 30 ohm are connected in parallel across a 12 V battery. Calculate: (a) current through each resistor, (b) total current, (c) total circuit resistance.
10. Derive Joule's law of heating H = I^2 R t and explain fuse wire rating.

Section D — Case Based & Long Numerical (4 Marks x 2 = 8 Marks)
11. An electric refrigerator rated 400 W operates 8 hours/day and an electric iron rated 800 W operates 2 hours/day. Calculate total energy cost for 30 days at Rs 5.50 per kWh.
12. V-I graph analysis for two conductors A and B; identify which has higher resistance and verify series vs parallel combination slopes.`,
  },
  {
    title: 'Daily Test — Nationalism in India (Source & Map)',
    subjectName: 'Social Science',
    daysAgo: 4,
    topic: 'Nationalism in India (History Ch. 2)',
    max_marks: 25,
    question_text: `CLASS 10 BOARD HOSTEL DAILY TEST — SOCIAL SCIENCE (25 Marks | 40 Mins)
Topic: Nationalism in India (Non-Cooperation, Civil Disobedience, Sense of Collective Belonging)

1. (2 Marks) Explain the impact of First World War on the Indian economy and nationalist movement.
2. (3 Marks) Why did Gandhiji decide to withdraw the Non-Cooperation Movement in February 1922?
3. (3 Marks) How did different social groups (rich peasants, poor peasants, industrialists) interpret Swaraj during Civil Disobedience?
4. (5 Marks) Compare Non-Cooperation Movement (1921) and Civil Disobedience Movement (1930) across participation, methods, and women's role.
5. (4 Marks — Case/Source Based) Read the extract on Salt March (Dandi) and answer why salt was chosen as a unifying symbol.
6. (3 Marks — Map & Timeline) Locate and label: (a) Champaran, (b) Chauri Chaura, (c) Dandi; and state the significance of Lahore Congress Session 1929.
7. (5 Marks) Explain how folklore, icons, and reinterpretation of history created a sense of collective belonging.`,
  },
  {
    title: 'Daily Test — Introduction to Trigonometry & Identities',
    subjectName: 'Mathematics',
    daysAgo: 2,
    topic: 'Introduction to Trigonometry (Ch. 8)',
    max_marks: 25,
    question_text: `CLASS 10 BOARD HOSTEL DAILY TEST — MATHEMATICS (25 Marks | 45 Mins)
Topic: Introduction to Trigonometry (Ratios, Standard Angles, Identities)

1. (2 Marks) If sin A = 3/4, calculate cos A and tan A with neat triangle diagram.
2. (2 Marks) Evaluate: (2 tan^2 45 + cos^2 30 - sin^2 60).
3. (3 Marks) If sin(A - B) = 1/2 and cos(A + B) = 1/2, 0 < A+B <= 90, A > B, find A and B.
4. (3 Marks) Prove: (sec A + tan A)(1 - sin A) = cos A.
5. (5 Marks) Prove: (sin theta - 2 sin^3 theta) / (2 cos^3 theta - cos theta) = tan theta.
6. (5 Marks) Prove: (cosec A - sin A)(sec A - cos A) = 1 / (tan A + cot A).
7. (5 Marks) Case Study: Ramp inclination & trigonometric ratios verification.`,
  },
];

export interface SampleTestEntry {
  roll_no: string;
  subjectName: string;
  daysAgo: number;
  topic: string;
  marks: number;
  max_marks: number;
  paperIndex?: number;
  remarks: string;
}

export const SAMPLE_TESTS: SampleTestEntry[] = [
  // 10 days ago - Science (Chemical Reactions)
  { roll_no: 'H10-01', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 21, max_marks: 25, remarks: 'Balanced equations accurate; missed state symbols in 2 answers.' },
  { roll_no: 'H10-02', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 24, max_marks: 25, remarks: 'Clean redox explanation.' },
  { roll_no: 'H10-03', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 15, max_marks: 25, remarks: 'Struggled with balancing redox equations and displacement conditions.' },
  { roll_no: 'H10-04', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 20, max_marks: 25, remarks: 'Careless mistake in MCQ assertion.' },
  { roll_no: 'H10-05', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 11, max_marks: 25, remarks: 'Needs drilling on chemical formulae and valency table.' },
  { roll_no: 'H10-06', subjectName: 'Science', daysAgo: 10, topic: 'Chemical Reactions & Equations', marks: 22, max_marks: 25, remarks: 'Good presentation.' },

  // 8 days ago - Mathematics Quadratic Equations (linked to Paper 0)
  { roll_no: 'H10-01', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 20, max_marks: 25, paperIndex: 0, remarks: 'Correct steps on train problem; sign slip in tap time equation.' },
  { roll_no: 'H10-02', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 23.5, max_marks: 25, paperIndex: 0, remarks: 'Strong case study solution.' },
  { roll_no: 'H10-03', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 13.5, max_marks: 25, paperIndex: 0, remarks: 'Could not set up equations for Q9, Q11, Q12 word problems.' },
  { roll_no: 'H10-04', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 19, max_marks: 25, paperIndex: 0, remarks: 'Lost marks in Q7 equal-roots discriminant condition.' },
  { roll_no: 'H10-05', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 10, max_marks: 25, paperIndex: 0, remarks: 'Left Section D unattempted due to slow factorization in Section B.' },
  { roll_no: 'H10-06', subjectName: 'Mathematics', daysAgo: 8, topic: 'Quadratic Equations (Ch. 4)', marks: 21, max_marks: 25, paperIndex: 0, remarks: 'Good overall; remember to reject negative speed/time explicitly.' },

  // 6 days ago - Science Electricity (linked to Paper 1)
  { roll_no: 'H10-01', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 22, max_marks: 25, paperIndex: 1, remarks: 'Strong numericals; forgot units on Q11 kWh step.' },
  { roll_no: 'H10-02', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 24.5, max_marks: 25, paperIndex: 1, remarks: 'Excellent V-I slope reasoning.' },
  { roll_no: 'H10-03', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 16, max_marks: 25, paperIndex: 1, remarks: 'Confused 1/R_total with R_total in parallel resistor sum.' },
  { roll_no: 'H10-04', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 18.5, max_marks: 25, paperIndex: 1, remarks: 'Missed Q3 assertion reason and circle resistance symmetry.' },
  { roll_no: 'H10-05', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 11.5, max_marks: 25, paperIndex: 1, remarks: 'Weak unit conversions (W to kW) and formula substitution.' },
  { roll_no: 'H10-06', subjectName: 'Science', daysAgo: 6, topic: 'Electricity (Physics Ch. 11)', marks: 20, max_marks: 25, paperIndex: 1, remarks: 'Good theory, minor arithmetic slip in Q9.' },

  // 5 days ago - English
  { roll_no: 'H10-01', subjectName: 'English', daysAgo: 5, topic: 'First Flight & Analytical Paragraph', marks: 21, max_marks: 25, remarks: 'Clear structure; tighten grammar tenses.' },
  { roll_no: 'H10-02', subjectName: 'English', daysAgo: 5, topic: 'First Flight & Analytical Paragraph', marks: 24, max_marks: 25, remarks: 'Sharp analytical paragraph.' },
  { roll_no: 'H10-03', subjectName: 'English', daysAgo: 5, topic: 'First Flight & Analytical Paragraph', marks: 18, max_marks: 25, remarks: 'Needs formal letter format revision.' },
  { roll_no: 'H10-05', subjectName: 'English', daysAgo: 5, topic: 'First Flight & Analytical Paragraph', marks: 14.5, max_marks: 25, remarks: 'Spelling & subject-verb agreement errors in long answer.' },

  // 4 days ago - Social Science (linked to Paper 2)
  { roll_no: 'H10-01', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 19.5, max_marks: 25, paperIndex: 2, remarks: 'Write answers in bullet points with bold keywords.' },
  { roll_no: 'H10-02', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 22.5, max_marks: 25, paperIndex: 2, remarks: 'Misplaced Chauri Chaura marker slightly on map.' },
  { roll_no: 'H10-03', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 15, max_marks: 25, paperIndex: 2, remarks: 'Mixed up Non-Cooperation and Civil Disobedience timelines.' },
  { roll_no: 'H10-04', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 21, max_marks: 25, paperIndex: 2, remarks: 'Well-organized 5-mark answers.' },
  { roll_no: 'H10-05', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 12.5, max_marks: 25, paperIndex: 2, remarks: 'Incomplete 5-mark answers; needs NCERT subheading practice.' },
  { roll_no: 'H10-06', subjectName: 'Social Science', daysAgo: 4, topic: 'Nationalism in India (History Ch. 2)', marks: 19, max_marks: 25, paperIndex: 2, remarks: 'Good source answer, missed 1 map location.' },

  // 3 days ago - Hindi
  { roll_no: 'H10-02', subjectName: 'Hindi / Second Language', daysAgo: 3, topic: 'Sparsh & Vyakaran (Samas/Padbandh)', marks: 23, max_marks: 25, remarks: 'Strong grammar accuracy.' },
  { roll_no: 'H10-03', subjectName: 'Hindi / Second Language', daysAgo: 3, topic: 'Sparsh & Vyakaran (Samas/Padbandh)', marks: 16.5, max_marks: 25, remarks: 'Matra errors in creative writing.' },
  { roll_no: 'H10-05', subjectName: 'Hindi / Second Language', daysAgo: 3, topic: 'Sparsh & Vyakaran (Samas/Padbandh)', marks: 14, max_marks: 25, remarks: 'Needs Padbandh identification drills.' },

  // 2 days ago - Mathematics Trigonometry (linked to Paper 3)
  { roll_no: 'H10-01', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 23, max_marks: 25, paperIndex: 3, remarks: 'Strong improvement in proofs; clean LHS = RHS steps.' },
  { roll_no: 'H10-02', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 24.5, max_marks: 25, paperIndex: 3, remarks: 'Near-perfect Board presentation.' },
  { roll_no: 'H10-03', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 14, max_marks: 25, paperIndex: 3, remarks: 'Got stuck converting sec/tan to sin/cos in Q5 and Q6.' },
  { roll_no: 'H10-04', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 17.5, max_marks: 25, paperIndex: 3, remarks: 'Score dipped from 76% to 70%; value table mix-up on cos 30 vs sin 30.' },
  { roll_no: 'H10-05', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 9.5, max_marks: 25, paperIndex: 3, remarks: 'Urgent 1-on-1 intervention needed on trig identities & angle table.' },
  { roll_no: 'H10-06', subjectName: 'Mathematics', daysAgo: 2, topic: 'Introduction to Trigonometry (Ch. 8)', marks: 22, max_marks: 25, paperIndex: 3, remarks: 'Very good identity steps.' },
];
