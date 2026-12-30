/**
 * Lightweight syllabus index (MIT License).
 *
 * Generated from the four catalogs by the flatten step. It carries only subject metadata and
 * compact lab rows, so the main bundle can list every subject and experiment without pulling a
 * single full catalog into the initial chunk. Full catalogs lazy-load through syllabusLoader.ts.
 */
import indexData from './syllabusIndex.data.json';
import {
  SUBJECT_IDS,
  type LabSection,
  type LabStatus,
  type RubricTemplate,
  type SubjectId,
} from '@/types';
import { isOneOf } from '@/utils/storage';

export interface LabSummary {
  id: string;
  subject: SubjectId;
  section: LabSection;
  marks: number | null;
  status: LabStatus;
  apparatusId: string | null;
  title: string;
  shortDescription: string;
}

export interface SubjectSummary {
  subject: SubjectId;
  name: string;
  tagline: string;
  overview: string;
  rubric: RubricTemplate;
  sectionOrder: LabSection[];
  labCount: number;
}

interface RawIndex {
  subjects: SubjectSummary[];
  labs: LabSummary[];
}

// One controlled cast: JSON imports widen literal-typed fields (subject, section, status) to string.
const RAW_INDEX = indexData as unknown as RawIndex;

export const LAB_SUMMARIES: readonly LabSummary[] = RAW_INDEX.labs;

const LAB_SUMMARY_BY_ID = new Map<string, LabSummary>();
for (const lab of LAB_SUMMARIES) {
  if (LAB_SUMMARY_BY_ID.has(lab.id)) {
    throw new Error('[syllabusIndex] duplicate lab id "' + lab.id + '"');
  }
  LAB_SUMMARY_BY_ID.set(lab.id, lab);
}

const SUBJECT_SUMMARY_BY_ID = new Map<SubjectId, SubjectSummary>();
for (const entry of RAW_INDEX.subjects) {
  SUBJECT_SUMMARY_BY_ID.set(entry.subject, entry);
}

/** Subject summaries in canonical navigation order: Physics, Chemistry, Botany, Zoology. */
export const SUBJECT_SUMMARIES: readonly SubjectSummary[] = SUBJECT_IDS.map((subject) => {
  const summary = SUBJECT_SUMMARY_BY_ID.get(subject);
  if (!summary) {
    throw new Error('[syllabusIndex] missing subject "' + subject + '"');
  }
  return summary;
});

export function isSubjectId(value: unknown): value is SubjectId {
  return isOneOf(SUBJECT_IDS, value);
}

export function getSubjectSummary(subject: string | undefined): SubjectSummary | undefined {
  return isSubjectId(subject) ? SUBJECT_SUMMARY_BY_ID.get(subject) : undefined;
}

export function getLabSummary(labId: string | undefined): LabSummary | undefined {
  return labId ? LAB_SUMMARY_BY_ID.get(labId) : undefined;
}

export function getLabSummariesBySubject(subject: SubjectId): readonly LabSummary[] {
  return LAB_SUMMARIES.filter((lab) => lab.subject === subject);
}

/** The four practicals that carry a complete authored workspace from TASK-001. */
export const FLAGSHIP_LAB_IDS = [
  'phy-a-01-vernier-callipers',
  'che-01-kmno4-oxalic-titration',
  'bot-01-mitosis-onion-root',
  'zoo-01-biomolecule-tests',
] as const;
export type FlagshipLabId = (typeof FLAGSHIP_LAB_IDS)[number];

/** The flagship practicals as compact summaries, in Physics, Chemistry, Botany, Zoology order. */
export const FLAGSHIP_LABS: readonly LabSummary[] = FLAGSHIP_LAB_IDS.map((id) => {
  const summary = LAB_SUMMARY_BY_ID.get(id);
  if (!summary) {
    throw new Error('[syllabusIndex] flagship lab "' + id + '" is missing from the index');
  }
  return summary;
});

export const TOTAL_LAB_COUNT = LAB_SUMMARIES.length;
export const TOTAL_SUBJECT_COUNT = SUBJECT_SUMMARIES.length;
export const TOTAL_MARKS_COVERED = SUBJECT_SUMMARIES.reduce(
  (sum, subject) => sum + subject.rubric.totalMarks,
  0,
);

// Development-only integrity check (stripped from production builds).
if (import.meta.env.DEV) {
  for (const lab of LAB_SUMMARIES) {
    const subject = SUBJECT_SUMMARY_BY_ID.get(lab.subject);
    if (!subject) {
      throw new Error('[syllabusIndex] ' + lab.id + ': unknown subject "' + lab.subject + '"');
    }
    if (!subject.sectionOrder.includes(lab.section)) {
      throw new Error(
        '[syllabusIndex] ' + lab.id + ': section "' + lab.section + '" is not listed in sectionOrder',
      );
    }
  }
}
