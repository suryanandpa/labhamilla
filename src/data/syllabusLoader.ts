/**
 * Lazy syllabus catalog loader (MIT License).
 *
 * Each catalog.json is imported through its own dynamic import, so Vite emits one small chunk per
 * subject and the initial bundle stays well under 500 kB. Normalization validates the controlled
 * vocabulary and fills conservative English defaults for non-flagship experiments.
 */
import {
  SUBJECT_IDS,
  type FaultDebuggerItem,
  type GraphSchema,
  type ImperfectionKey,
  type LabDefinition,
  type LabSection,
  type LabStatus,
  type ObservationColumnSchema,
  type PrincipleAndFormula,
  type RecordBlueprint,
  type RubricTemplate,
  type SubjectCatalog,
  type SubjectId,
  type VivaItem,
  type VideoSlot,
} from '@/types';
import { isOneOf } from '@/utils/storage';
import { getLabSummary } from './syllabusIndex';

const LAB_SECTIONS = [
  'A',
  'B',
  'quantitative',
  'qualitative',
  'organic',
  'microscopy',
  'spotter',
  'taxonomy',
  'physiology',
  'biochemistry',
  'histology-models',
] as const satisfies readonly LabSection[];

const LAB_STATUSES = ['planned', 'shell-ready', 'live'] as const satisfies readonly LabStatus[];
const IMPERFECTION_KEY_LIST: readonly ImperfectionKey[] = [
  'zeroError',
  'parallaxOffset',
  'reactionDelay',
  'buretteOvershoot',
];

interface RawLab {
  id: string;
  subject: string;
  section: string;
  marks?: number | null;
  status?: string;
  apparatusId?: string | null;
  title: string;
  shortDescription: string;
  aim: string;
  principleAndFormula?: Partial<PrincipleAndFormula>;
  imperfectionsSupported?: string[];
  observationSchema?: ObservationColumnSchema[];
  graphSchema?: GraphSchema | null;
  recordBlueprint?: Partial<RecordBlueprint>;
  vivaBank?: VivaItem[];
  faultDebugger?: FaultDebuggerItem[];
  videoSlot?: VideoSlot | null;
}

interface RawCatalog {
  subject: string;
  version: string;
  name: string;
  tagline: string;
  overview: string;
  rubric: RubricTemplate;
  sectionOrder: string[];
  labs: RawLab[];
}

type CatalogModule = { default: unknown };

const CATALOG_LOADERS: Readonly<Record<SubjectId, () => Promise<CatalogModule>>> = {
  physics: () => import('@data/syllabus/physics/catalog.json'),
  chemistry: () => import('@data/syllabus/chemistry/catalog.json'),
  botany: () => import('@data/syllabus/botany/catalog.json'),
  zoology: () => import('@data/syllabus/zoology/catalog.json'),
};

const DEFAULT_PROCEDURE: readonly string[] = [
  'Arrange the apparatus neatly and check that every component is clean and ready.',
  "Carry out the experiment following your teacher's instructions and record each observation carefully.",
  'Tabulate the readings, complete the calculation and write the result with the correct unit.',
];

const GENERIC_DIAGRAM_NOTE =
  'Draw a neat labelled diagram of the apparatus or procedure in the space below.';
const GENERIC_TABULAR_NOTE =
  'Record the observations in a neat tabular column with proper headings and units.';
const GENERIC_CALCULATION =
  'Show the formula, substitute the mean observed values with units and calculate the final result step by step.';
const GENERIC_RESULT =
  'Write the final result of the experiment with the correct SI unit and significant figures.';

function fail(labId: string, message: string): never {
  throw new Error('[syllabusLoader] ' + labId + ': ' + message);
}

function normalizeImperfections(raw: string[] | undefined): ImperfectionKey[] {
  if (!raw) return [];
  return raw.filter((key): key is ImperfectionKey => isOneOf(IMPERFECTION_KEY_LIST, key));
}

function normalizeLab(raw: RawLab, catalogSubject: SubjectId): LabDefinition {
  if (!raw.id) fail('(missing id)', 'lab id is required');
  if (raw.subject !== catalogSubject) {
    fail(raw.id, 'subject "' + raw.subject + '" does not match catalog "' + catalogSubject + '"');
  }
  if (!isOneOf(LAB_SECTIONS, raw.section)) {
    fail(raw.id, 'unknown section "' + raw.section + '"');
  }

  const section: LabSection = raw.section;
  const status: LabStatus = isOneOf(LAB_STATUSES, raw.status) ? raw.status : 'shell-ready';

  const summary = raw.principleAndFormula?.summary ?? raw.aim;
  const formulas = raw.principleAndFormula?.formulas ?? [];

  const blueprint = raw.recordBlueprint;
  const recordBlueprint: RecordBlueprint = {
    aim: blueprint?.aim ?? raw.aim,
    apparatus: blueprint?.apparatus ?? [],
    principle: blueprint?.principle ?? summary,
    formulas: blueprint?.formulas ?? formulas,
    diagramNote: blueprint?.diagramNote ?? GENERIC_DIAGRAM_NOTE,
    procedure:
      blueprint?.procedure && blueprint.procedure.length > 0
        ? blueprint.procedure
        : [...DEFAULT_PROCEDURE],
    tabularNote: blueprint?.tabularNote ?? GENERIC_TABULAR_NOTE,
    calculation: blueprint?.calculation ?? GENERIC_CALCULATION,
    result: blueprint?.result ?? GENERIC_RESULT,
  };

  return {
    id: raw.id,
    subject: catalogSubject,
    section,
    marks: typeof raw.marks === 'number' ? raw.marks : null,
    status,
    apparatusId: raw.apparatusId ?? null,
    title: raw.title,
    shortDescription: raw.shortDescription,
    aim: raw.aim,
    principleAndFormula: {
      summary,
      formulas,
      ...(raw.principleAndFormula?.requiresPreGate ? { requiresPreGate: true } : {}),
    },
    imperfectionsSupported: normalizeImperfections(raw.imperfectionsSupported),
    observationSchema: raw.observationSchema ?? [],
    graphSchema: raw.graphSchema ?? null,
    recordBlueprint,
    vivaBank: raw.vivaBank ?? [],
    faultDebugger: raw.faultDebugger ?? [],
    videoSlot: raw.videoSlot ?? null,
  };
}

function normalizeCatalog(subject: SubjectId, raw: RawCatalog): SubjectCatalog {
  if (!raw || typeof raw !== 'object') {
    throw new Error('[syllabusLoader] ' + subject + ': catalog file is not an object');
  }
  if (raw.subject !== subject) {
    throw new Error(
      '[syllabusLoader] ' + subject + ': catalog file declares subject "' + raw.subject + '"',
    );
  }
  const sectionOrder = raw.sectionOrder.map((section) => {
    if (!isOneOf(LAB_SECTIONS, section)) {
      throw new Error(
        '[syllabusLoader] ' + subject + ': unknown sectionOrder entry "' + section + '"',
      );
    }
    return section;
  });
  return {
    subject,
    version: raw.version,
    name: raw.name,
    tagline: raw.tagline,
    overview: raw.overview,
    rubric: raw.rubric,
    sectionOrder,
    labs: raw.labs.map((lab) => normalizeLab(lab, subject)),
  };
}

const catalogCache = new Map<SubjectId, SubjectCatalog>();
const catalogPending = new Map<SubjectId, Promise<SubjectCatalog>>();

/** Loads (and memoizes) one subject catalog. Concurrent callers share the same promise. */
export function loadSubjectCatalog(subjectId: SubjectId): Promise<SubjectCatalog> {
  const cached = catalogCache.get(subjectId);
  if (cached) return Promise.resolve(cached);
  const pending = catalogPending.get(subjectId);
  if (pending) return pending;

  const promise = CATALOG_LOADERS[subjectId]()
    .then((module) => {
      const catalog = normalizeCatalog(subjectId, module.default as RawCatalog);
      catalogCache.set(subjectId, catalog);
      catalogPending.delete(subjectId);
      return catalog;
    })
    .catch((error: unknown) => {
      catalogPending.delete(subjectId);
      throw error;
    });
  catalogPending.set(subjectId, promise);
  return promise;
}

export interface LabWithCatalog {
  lab: LabDefinition;
  catalog: SubjectCatalog;
}

/** Resolves a lab ID through the compact index, then lazy-loads only its subject catalog. */
export async function loadLabWithCatalog(
  labId: string | undefined,
): Promise<LabWithCatalog | undefined> {
  const summary = getLabSummary(labId);
  if (!summary) return undefined;
  const catalog = await loadSubjectCatalog(summary.subject);
  const lab = catalog.labs.find((item) => item.id === summary.id);
  if (!lab) return undefined;
  return { lab, catalog };
}

/** Warm every catalog in parallel (used by dev integrity checks or future prefetching). */
export function loadAllCatalogs(): Promise<SubjectCatalog[]> {
  return Promise.all(SUBJECT_IDS.map((subject) => loadSubjectCatalog(subject)));
}
