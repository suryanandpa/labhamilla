/**
 * Labhamilla core syllabus contracts (MIT License).
 * Declarative experiment metadata lives in data/syllabus/<subject>/catalog.json (CC BY-SA 4.0).
 */

import type { GraphSchema, ObservationColumnSchema } from './observation';
import type { RubricTemplate } from './rubric';

/** The four Kerala SCERT / DHSE Higher Secondary practical modules. Mathematics is intentionally excluded. */
export const SUBJECT_IDS = ['physics', 'chemistry', 'botany', 'zoology'] as const;
export type SubjectId = (typeof SUBJECT_IDS)[number];

/** Workspace modes. exam hides hints and rolls a deterministic seeded attempt. */
export type ExamMode = 'learn' | 'auto-demo' | 'exam';

/** Implementation status of a catalog lab. Only live labs mount a real apparatus module. */
export type LabStatus = 'planned' | 'shell-ready' | 'live';

/** Section taxonomy shared across the four subjects. Physics uses A / B. */
export type LabSection =
  | 'A'
  | 'B'
  | 'quantitative'
  | 'qualitative'
  | 'organic'
  | 'microscopy'
  | 'spotter'
  | 'taxonomy'
  | 'physiology'
  | 'biochemistry'
  | 'histology-models';

/** Imperfection switches understood by the shared apparatus contract. */
export const IMPERFECTION_KEYS = [
  'zeroError',
  'parallaxOffset',
  'reactionDelay',
  'buretteOvershoot',
] as const;
export type ImperfectionKey = (typeof IMPERFECTION_KEYS)[number];
export type ImperfectionFlags = Record<ImperfectionKey, boolean>;

export interface PrincipleAndFormula {
  summary: string;
  /** Plain-text formula lines (monospace display). LaTeX is intentionally avoided for offline simplicity. */
  formulas: string[];
  /** Chemistry titrations set this to gate the burette behind the 5-minute Principle & Procedure step. */
  requiresPreGate?: boolean;
}

export interface RecordBlueprint {
  aim: string;
  apparatus: string[];
  principle: string;
  formulas: string[];
  diagramNote: string;
  procedure: string[];
  tabularNote?: string;
  calculation: string;
  result: string;
}

export interface VivaItem {
  id: string;
  question: string;
  answer: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface FaultDebuggerItem {
  id: string;
  symptom: string;
  cause: string;
  fix: string;
}

/** Optional curated real-lab recording. Never auto-loaded; mounted only after an explicit click while online. */
export interface VideoSlot {
  youtubeId?: string;
  title?: string;
  channel?: string;
  verifiedDate?: string;
}

/** Complete declarative definition of one experiment, as stored in data/syllabus/<subject>/catalog.json. */
export interface LabDefinition {
  id: string;
  subject: SubjectId;
  section: LabSection;
  /** Marks for this experiment, or null when the subject rubric does not assign per-experiment marks. */
  marks: number | null;
  status: LabStatus;
  apparatusId: string | null;
  title: string;
  shortDescription: string;
  aim: string;
  principleAndFormula: PrincipleAndFormula;
  imperfectionsSupported: ImperfectionKey[];
  observationSchema: ObservationColumnSchema[];
  graphSchema: GraphSchema | null;
  recordBlueprint: RecordBlueprint;
  vivaBank: VivaItem[];
  faultDebugger: FaultDebuggerItem[];
  videoSlot: VideoSlot | null;
}

/** Subject-level metadata + labs, as stored in one catalog.json per subject. */
export interface SubjectCatalog {
  subject: SubjectId;
  version: string;
  name: string;
  tagline: string;
  overview: string;
  rubric: RubricTemplate;
  /** Ordered section keys for the hub's section filters. */
  sectionOrder: LabSection[];
  labs: LabDefinition[];
}

// Re-exported here to keep the syllabus contract self-contained for data files.
export type { ObservationColumnSchema, GraphSchema, RubricTemplate };
