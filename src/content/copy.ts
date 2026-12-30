import type { ExamMode, GraphCurveType, ImperfectionKey, LabSection, LabStatus, SubjectId } from '@/types';

/** Shared UI copy. English + Latin-script Manglish only (DESIGN.md v3.0). */
export const COMMON_COPY = {
  loading: 'Loading…',
  brandName: 'Labhamilla',
  tagline: 'Free & open virtual science lab',
  skipToContent: 'Skip to main content',
  primaryNavLabel: 'Primary navigation',
  mobileNavLabel: 'Mobile navigation',
  home: 'Home',
  about: 'About',
  backHome: 'Back to home',
  backToSubject: 'Back to subject',
  reloadApp: 'Reload app',
  print: 'Print / Save PDF',
  opensInNewTab: 'opens in a new tab',
} as const;

export const THEME_COPY = {
  label: 'Theme',
  toDark: 'Switch to dark theme',
  toLight: 'Switch to light theme',
} as const;

export const SFX_COPY = {
  mute: 'Mute sound effects',
  unmute: 'Unmute sound effects',
  mutedBadge: 'Sound off',
} as const;

export const OFFLINE_COPY = {
  badge: 'Offline',
  title: 'You are offline',
  message: 'No worries. Labhamilla keeps working. Everything you need is already saved on this device.',
} as const;

export const FOOTER_COPY = {
  license: 'Code: MIT. Content: CC BY-SA 4.0.',
  note: 'Free forever. No ads, no paywalls, no accounts.',
  about: 'About, license & attribution',
  disclaimer:
    "An independent open-source project for Kerala's Higher Secondary science classrooms. Not affiliated with SCERT or DHSE.",
} as const;

export const ERROR_COPY = {
  title: 'Something went wrong',
  message: 'This screen hit an unexpected error. Your saved preferences are safe. Try loading the app again.',
  detail: 'Technical detail',
  home: 'Go to Home',
} as const;

export const NOT_FOUND_COPY = {
  code: '404',
  title: 'Page not found',
  message: "We couldn't find that page. It may have moved, or the link is mistyped.",
  subjectTitle: 'Subject not available',
  subjectMessage:
    'Labhamilla covers exactly four Higher Secondary science subjects: Physics, Chemistry, Botany and Zoology. Mathematics is not part of this lab.',
  labTitle: 'Lab not found',
  labMessage: "We couldn't find a practical with that ID in the Kerala SCERT / DHSE catalog.",
  availableSubjects: 'Available subjects',
  openHub: 'Open subject',
  home: 'Go to Home',
} as const;

export const SUBJECT_NAV_LABELS: Readonly<Record<SubjectId, { label: string; short: string }>> = {
  physics: { label: 'Physics', short: 'Physics' },
  chemistry: { label: 'Chemistry', short: 'Chem' },
  botany: { label: 'Botany', short: 'Botany' },
  zoology: { label: 'Zoology', short: 'Zoology' },
};

export const SECTION_LABELS: Readonly<Record<LabSection, { label: string; long: string }>> = {
  A: { label: 'Section A', long: 'Section A, First Year' },
  B: { label: 'Section B', long: 'Section B, Second Year' },
  quantitative: { label: 'Quantitative', long: 'Quantitative, Volumetric analysis' },
  qualitative: { label: 'Qualitative', long: 'Qualitative, Salt analysis' },
  organic: { label: 'Organic', long: 'Organic, Functional group analysis' },
  microscopy: { label: 'Microscopy', long: 'Microscopy & slide study' },
  spotter: { label: 'Spotters', long: 'Timed spotters' },
  taxonomy: { label: 'Taxonomy', long: 'Taxonomy, Floral diagram & formula' },
  physiology: { label: 'Physiology', long: 'Plant physiology experiments' },
  biochemistry: { label: 'Biochemistry', long: 'Biochemical wet labs' },
  'histology-models': { label: 'Histology & Models', long: 'Histology slides & models' },
};

export const STATUS_LABELS: Readonly<Record<LabStatus, string>> = {
  live: 'Ready',
  'shell-ready': 'Coming Soon',
  planned: 'Planned',
};

export const STATUS_TONES: Readonly<Record<LabStatus, 'ok' | 'accent' | 'neutral'>> = {
  live: 'ok',
  'shell-ready': 'accent',
  planned: 'neutral',
};

export const IMPERFECTION_COPY: Readonly<Record<ImperfectionKey, { label: string; text: string }>> = {
  zeroError: { label: 'Zero error', text: 'Instrument jaws or scale start slightly off zero.' },
  parallaxOffset: { label: 'Parallax', text: 'Reading shifts when the eye is not level with the meniscus or pointer.' },
  reactionDelay: { label: 'Reaction delay', text: 'Colour or endpoint appears a moment after the true equivalence point.' },
  buretteOvershoot: { label: 'Burette overshoot', text: 'The stopcock lets a little extra titre through past the endpoint.' },
};

export const HOME_COPY = {
  headline: 'Labhamilla',
  intro:
    'Practice your Kerala Higher Secondary science practicals one small step at a time — free, offline and zero stress.',
  startCta: 'Start Practicing',
  aboutLink: 'About & licenses',
  offlineReady: 'Works offline',
  offlineOnline: 'Saved on this device. Install once and it keeps working offline.',
  offlineOffline: "You're offline. Everything still works.",
  priorityTitle: 'Quick-Start Practicals',
  priorityNote: 'Four ready-to-explore practicals with full record sheets and What Went Wrong? notes.',
  open: 'Open',
  subjectsTitle: 'Pick your subject',
  marksLabel: 'marks',
  labsLabel: 'practicals',
  subjectLink: 'Open subject',
  targetNote: 'Built for the Kerala SCERT / DHSE Higher Secondary practical scheme.',
} as const;

export const HUB_COPY = {
  rubricTitle: 'DHSE marking scheme',
  rubricNote: 'Marks breakdown for the Kerala DHSE Higher Secondary practical scheme.',
  colComponent: 'Component',
  colMarks: 'Marks',
  colStatus: 'Status',
  verified: 'Verified',
  awaiting: 'Awaiting circular',
  pendingNote:
    'Internal sub-marks beyond the anchored marks are configurable and awaiting official circular verification.',
  totalLabel: 'Total',
  experimentsTitle: 'Experiments',
  filterLabel: 'Filter by section',
  all: 'All',
  searchLabel: 'Search practicals',
  searchPlaceholder: 'Search by name or ID…',
  noResultsTitle: 'No practicals match your search',
  noResultsText: 'Try a shorter keyword, or switch the section filter back to All.',
  clearFilters: 'Clear search & filters',
  colId: 'ID',
  colPractical: 'Practical',
  colSection: 'Section',
  marksUnit: 'marks',
  openLab: 'Open',
  noMarks: 'Pool',
  notItemised: 'Not itemised',
  resultCount: (shown: number, total: number) => shown + ' of ' + total + ' practicals',
  poolHint: 'Marks are awarded through the combined practical exam rather than per experiment.',
} as const;

export const LAB_PAGE_COPY = {
  loading: 'Getting your bench ready…',
  loadingHint: 'Fetching this experiment from the offline catalog.',
  errorTitle: "This practical didn't load",
  errorText:
    'The catalog file for this subject could not be read. Check your connection or browser storage, then try again.',
  retry: 'Try again',
} as const;

export const ABOUT_COPY = {
  title: 'About Labhamilla',
  lead: 'Labhamilla is a free, open-source, offline-first virtual science laboratory for Kerala SCERT and DHSE Higher Secondary practicals in Physics, Chemistry, Botany and Zoology. Mathematics is deliberately excluded.',
  name: {
    title: 'Name & mission',
    paragraphs: [
      'Labhamilla is a playful Malayalam double-pun that pairs "Lab" with "no profit, no use", a nod to the project\'s forever-free, anti-paywall, student-first ethos.',
      'The mission is simple: every Kerala Higher Secondary student should be able to rehearse a practical on any phone or computer, online or offline, without an account, an advertisement or a fee. Each experiment follows the SCERT and DHSE practical scheme, with honest labels wherever an official circular is still awaited.',
    ],
  },
  license: {
    title: 'Dual license',
    intro: 'Labhamilla uses two licenses so code and learning content can each be shared and reused cleanly.',
    code: {
      badge: 'MIT',
      title: 'Application code',
      text: 'Everything under src/ is released under the MIT License. You may use, copy, modify and redistribute the code, including in commercial projects, provided the copyright notice and permission notice are kept.',
    },
    content: {
      badge: 'CC BY-SA 4.0',
      title: 'Syllabus data, docs and original diagrams',
      text: 'The syllabus catalogs under data/, written explanations and original diagrams are released under Creative Commons Attribution-ShareAlike 4.0. Reuse them with credit to Labhamilla and share adaptations under the same license.',
    },
  },
  firewall: {
    title: 'Clean-room promise',
    paragraphs: [
      'Only original work and permissively licensed dependencies enter this repository. Code, text, figures and assets from Indian Virtual Labs (AGPL-3.0), PhET (GPL), CircuitJS1 (GPL-2.0), OLabs (proprietary) and OpenStax figures (CC BY-NC-SA) are never copied, adapted or bundled.',
      'The interface ships three locally bundled open fonts under the SIL Open Font License 1.1: Fredoka for headings and buttons, Nunito for body text, and JetBrains Mono for numbers, ticks and tables. No font, sound or script is fetched from a third-party CDN, so the app stays fully functional offline.',
    ],
  },
  roast: {
    title: 'Roast Dial & teacher tip',
    paragraphs: [
      'Lab Buddy, the little mascot in the corner, speaks in one of three tones chosen from the Roast Dial in the header: Classroom (warm, teacher-safe English), Chayakada (cheeky Kerala tea-shop senior in Manglish and English, the default) and Unfiltered (deadpan bro-roast). The choice is saved on this device only.',
      'Teachers projecting in class: switch the Roast Dial to Classroom for plain, encouraging English. Exam Test always hides hints and answers, whatever the dial says.',
    ],
  },
  logo: {
    title: 'Custom logo slot',
    paragraphs: [
      'The chunky light-orange flask shown in the header is an original Labhamilla mark. To swap it everywhere, drop a square logo.svg (or logo.png) into the project\'s public folder and rebuild. No code edits are needed, and the flask stays as the fallback until then.',
    ],
  },
  attribution: {
    title: 'Attribution & repository',
    paragraphs: [
      'ATTRIBUTION.md records every third-party font, library and reference used in the project, along with its license and source.',
      'The repository link below still points to the placeholder slug configured for this preview build. It will be replaced with the live repository address before the public release.',
    ],
    attributionLink: 'Open ATTRIBUTION.md',
    repoLink: 'Open GitHub repository',
  },
  errors: {
    title: 'Reporting errors',
    paragraphs: [
      'Syllabus details, marking schemes and question wording can change or contain mistakes. Every lab workspace has a "Spot an Exam Error" button that opens a pre-filled GitHub issue with the lab ID, subject and current mode.',
      'Please include the exact question, answer, rubric mark or wording you believe is wrong, and cite the official SCERT or DHSE source if you have one. Verified corrections are folded into the catalog in the next update.',
    ],
  },
} as const;

export const MODE_LABELS: Readonly<Record<ExamMode, { label: string; hint: string }>> = {
  learn: {
    label: 'Guided Practice',
    hint: 'Baby steps with hints, viva cards and What Went Wrong? notes switched on.',
  },
  'auto-demo': {
    label: 'Watch How',
    hint: 'Step through the procedure at your own pace with optional voice narration.',
  },
  exam: {
    label: 'Exam Test',
    hint: 'Quiet test conditions: hints hidden, timer running, Real Lab Mess-Ups optional.',
  },
};

export const WORKSPACE_TAB_LABELS: Readonly<Record<string, string>> = {
  simulator: 'Bench',
  observations: 'Observations',
  record: 'Record Sheet',
  viva: 'Viva & Fixes',
  video: 'Real Video',
};

export const WORKSPACE_TAB_ORDER = ['simulator', 'observations', 'record', 'viva', 'video'] as const;

export const WORKSPACE_COPY = {
  header: {
    errorButton: 'Spot an Exam Error',
    errorHint: 'Opens a pre-filled GitHub issue with this lab ID, subject and mode.',
    marksLabel: 'marks',
    poolLabel: 'Practical pool',
    previewNote:
      'Coming Soon Bench: the interactive apparatus is on its way. Everything else in this workspace is ready to use today.',
    detailsLabel: 'Details',
    detailsPopoverLabel: 'Practical details',
    detailsId: 'Practical ID',
    detailsApparatus: 'Apparatus key',
    detailsSeed: 'Attempt seed',
    detailsSeedClean: 'Not used in this mode',
    detailsSection: 'Section',
    detailsStatus: 'Bench status',
  },
  modeLabel: 'How do you want to practise?',
  imperfections: {
    label: 'Real Lab Mess-Ups',
    infoLabel: 'About Real Lab Mess-Ups',
    caption:
      'Simulates realistic bench mistakes such as zero error, parallax, reaction delay and burette overshoot so readings behave like a real lab.',
    examNote: 'Paused during Exam Test so every attempt starts from a clean bench.',
    supportedLabel: 'Supported by this experiment',
    supportedNone: 'No Real Lab Mess-Ups are planned for this experiment yet.',
    activeCount: (count: number) => count + ' on',
    off: 'Off',
  },
  exam: {
    stripLabel: 'Exam Test',
    elapsed: 'Time',
    attempt: 'Attempt',
    newAttempt: 'New attempt',
    hintsHidden: 'Hints are off',
    hintsHiddenText: 'Viva answers and What Went Wrong? notes stay locked until you leave Exam Test.',
    seedNote: 'Every random unknown comes from this attempt seed, so you can review the attempt later.',
    imperfectionsPaused: 'Real Lab Mess-Ups are paused in Exam Test.',
    preGateLabel: '5-minute Principle & Procedure gate',
    preGateMarks: 'marks',
    preGateText:
      'Confirm your principle and procedure within the first five minutes. The burette unlocks only after this gate, and the examiner supplies the standard solution.',
    noGate: 'The timer is running. Hints stay hidden in Exam Test.',
  },
  autoDemo: {
    label: 'Watch How',
    step: (current: number, total: number) => 'Step ' + current + ' of ' + total,
    previewNote: 'Step-by-step procedure preview. The animated apparatus and synced callouts arrive with the live bench.',
    narration: 'Voice narration',
    narrationHint: "Reads each step aloud with your browser's speech engine. Nothing is sent to a server.",
    narrationUnsupported: "Voice narration isn't supported in this browser. Captions still work.",
    narrationOn: 'On',
    narrationOff: 'Off',
    previous: 'Previous step',
    next: 'Next step',
    pause: 'Pause walkthrough',
    play: 'Play walkthrough',
  },
  tabsLabel: 'Lab workspace sections',
  simulator: {
    heading: 'Your bench',
    shellBadge: 'Coming Soon Bench',
    stageNote:
      'This is where the interactive apparatus will live. Until then, explore the other tabs: the observation format, record sheet and What Went Wrong? notes are ready now.',
    apparatusLabel: 'Apparatus',
    apparatusNone: 'Not assigned yet',
    statusLabel: 'Bench status',
    statusPreview: 'Coming Soon Bench, interactive apparatus arrives in the next milestone',
    statusLive: 'Live apparatus attached',
    modeLabel: 'Mode',
    seedLabel: 'Attempt seed',
    seedClean: 'Not used in this mode',
    supportedTitle: 'Real Lab Mess-Ups this apparatus will simulate',
    supportedNone: 'No Real Lab Mess-Ups are planned for this experiment yet.',
    imperfectionActive: 'On',
    imperfectionInactive: 'Off',
    jumpLabel: 'Keep exploring',
    jumpObservations: 'See observation format',
    jumpRecord: 'Open record sheet',
    jumpViva: 'What Went Wrong?',
    examNotice: 'In Exam Test the live apparatus rolls its unknowns from the attempt seed and keeps hints locked.',
  },
  observations: {
    heading: 'Observation table',
    note:
      'SCERT-style columns for this experiment. With the live apparatus each reading lands here automatically; until then, this is the exact column format to expect.',
    serial: 'No.',
    unit: 'Unit',
    noUnit: 'unitless',
    emptyTitle: 'No readings recorded yet',
    emptyText: 'Readings will appear here as you record them on the bench. The blank rows show how the table fills.',
    expectedFormat: 'Expected format',
    typeDecimal: 'decimal',
    typeInteger: 'whole number',
    typeText: 'text',
    sigFigs: (count: number) => count + ' s.f.',
    decimals: (count: number) => count + ' d.p.',
    sampleBadge: 'Blank table, not real readings',
    checkerTitle: 'SI unit & significant figure checker',
    checkerText:
      'Planned for the live bench: each reading is checked against the unit and significant figures above before it enters the table.',
    checkerBadge: 'Planned',
    graphTitle: 'Graph space',
    graphNote: 'The graph draws itself only when a live, graph-enabled practical ships, so it never slows the first offline load.',
    graphX: 'X axis',
    graphY: 'Y axis',
    graphCurve: 'Expected curve',
    graphHint: 'Analysis',
    graphEmptyTitle: 'No graph defined for this experiment',
    graphEmptyText: 'When this experiment has plottable data, its axes and expected curve will be shown here.',
  },
  curves: {
    linear: 'Straight line',
    smooth: 'Smooth curve',
    scatter: 'Scatter plot',
    inverse: 'Inverse curve',
    exponential: 'Exponential curve',
  } as Readonly<Record<GraphCurveType, string>>,
  record: {
    heading: 'Practical record sheet',
    note: 'Kerala practical record format, ready to print. Printing always produces a clean black-on-white sheet, even while the app is in dark mode.',
    printButton: 'Print / Save PDF',
    printHint: "Opens your browser's print dialog. Choose 'Save as PDF' to download a copy.",
    sheetBrand: 'Labhamilla. Kerala DHSE Practical Record',
    subject: 'Subject',
    section: 'Section',
    marks: 'Marks',
    name: 'Name',
    classDivision: 'Class & Division',
    rollNo: 'Roll No.',
    date: 'Date',
    aim: 'Aim',
    apparatus: 'Apparatus',
    principle: 'Principle & Formula',
    diagram: 'Diagram',
    diagramNote: 'Draw the neat labelled diagram of the apparatus here.',
    tabular: 'Tabular Column',
    tabularEmpty: 'Observation columns for this experiment',
    calculation: 'Calculation',
    result: 'Result',
    signature: "Teacher's Signature",
    pageNote: 'Generated offline with Labhamilla, free & open-source virtual science lab',
  },
  viva: {
    heading: 'Viva Voce',
    subtitle: 'Tap a question to reveal its answer.',
    showAnswer: 'Show answer',
    hideAnswer: 'Hide answer',
    difficulty: 'Level',
    emptyTitle: 'Viva bank coming soon',
    emptyText: 'Questions for this experiment are still being written. The flagship practicals already include a full set.',
    examTitle: 'Hidden during Exam Test',
    examText:
      'Viva answers and What Went Wrong? notes are locked while you practise under Exam Test conditions. Switch to Guided Practice or Watch How to study them.',
    switchToLearn: 'Switch to Guided Practice',
    count: (count: number) => count + (count === 1 ? ' question' : ' questions'),
  },
  vivaLevels: {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  },
  debugger: {
    heading: 'What Went Wrong?',
    subtitle: 'Match the symptom, understand the cause, apply the fix.',
    symptom: 'Symptom',
    cause: 'Cause',
    fix: 'Fix',
    emptyTitle: 'No What Went Wrong? notes yet',
    emptyText: 'Common lab mistakes for this experiment will be added together with its live bench.',
    count: (count: number) => count + (count === 1 ? ' note' : ' notes'),
  },
  video: {
    heading: 'Real lab video',
    policyTitle: 'No AI-generated lab videos.',
    policyText:
      'Only curated real laboratory recordings are linked here, never AI-generated footage. A video loads from youtube-nocookie.com only after you press Load Video, and only while you are online.',
    unconfiguredTitle: 'No verified video linked yet',
    unconfiguredText:
      "No recording has been verified for this experiment. Teachers and students can propose a Kerala lab recording through the 'Spot an Exam Error' link.",
    offlineTitle: "You're offline",
    offlineText:
      'Real-lab videos need an internet connection. Everything else in this lab keeps working offline. Reconnect when you want to watch.',
    loadButton: 'Load Video',
    loading: 'Loading video…',
    privacyNote: 'Privacy-enhanced embed from youtube-nocookie.com',
    openOnYouTube: 'Open on YouTube',
    channel: 'Channel',
    verifiedOn: (date: string) => 'Verified ' + date,
    iframeTitle: (title: string) => 'Real laboratory video: ' + title,
    loadErrorTitle: "Video didn't load",
    loadErrorText: "The embed could not be shown. Check your connection, or open the video directly on YouTube.",
  },
  footerNote: "Readings in this workspace are for practice only. Always follow your teacher's instructions in the lab.",
} as const;
