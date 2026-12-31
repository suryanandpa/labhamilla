import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, Sun } from 'lucide-react';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import { leastSquaresFit, type GraphPoint } from '@/apparatus/shared/graphMath';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine, type CoachEngineController } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { OpticalBenchSvg } from './OpticalBenchSvg';
import { ParallaxDials } from './ParallaxDials';
import { ReadingForm, type ReadingFormFeedback } from './ReadingForm';
import { getOpticalBenchPreset, buildSupplyBadges, type OpticalBenchPreset } from './opticalBenchPresets';
import {
  OB_STEP_CM,
  TRIAL_COUNT,
  cclArrangementOrder,
  clampEyeDeg,
  clampRailCm,
  clArrangementOrder,
  computeIndexCorrectionCm,
  f2SignedFromCombination,
  focalFromReadingsCm,
  generateConcaveSpec,
  generateConvexSpec,
  generateLiquidSpec,
  generateMirrorSpec,
  gradeConcaveAttempt,
  gradeConvexAttempt,
  gradeLiquidAttempt,
  gradeMirrorAttempt,
  initialEyeOffsetDeg,
  liquidRefractiveIndex,
  llArrangementOrder,
  mirArrangementOrder,
  obParallaxGapMm,
  parseDimensionlessInput,
  parseIndexInput,
  parseReadingInUnit,
  parseReciprocalCmInput,
  pickConcaveViva,
  pickConvexViva,
  pickLiquidViva,
  pickMirrorViva,
  realImageDistanceCm,
  type ConcaveAttemptRow,
  type ConcaveGradeResult,
  type ConcaveSpec,
  type ConvexAttemptRow,
  type ConvexGradeResult,
  type ConvexSpec,
  type LiquidAttemptRow,
  type LiquidGradeResult,
  type LiquidSpec,
  type MirrorAttemptRow,
  type MirrorGradeResult,
  type MirrorSpec,
  type ObRowTruth,
  type OpticalBenchVivaPrompt,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

type ObSpecBundle =
  | { kind: 'convex'; data: ConvexSpec }
  | { kind: 'mirror'; data: MirrorSpec }
  | { kind: 'concave'; data: ConcaveSpec }
  | { kind: 'liquid'; data: LiquidSpec };

type ObGradeResult =
  | ConvexGradeResult
  | MirrorGradeResult
  | ConcaveGradeResult
  | LiquidGradeResult;

interface TrackedObRow {
  recordId: string;
  trialSlot: number;
  values: Record<string, string>;
  truth: ObRowTruth;
}

interface SubmittedState {
  kind: ObSpecBundle['kind'];
  result: ObGradeResult;
}

const ARRANGEMENT_WRONG_TEXT: Readonly<Record<OpticalBenchPreset['labId'], string>> = {
  'phy-b-05-convex-lens':
    'Not that one — object needle LEFT of the lens, the lens stand at 70.0 cm, and the image needle RIGHT of it (the real image forms on the lens’s other side).',
  'phy-b-06-concave-mirror':
    'Not that one — the mirror must face the needles, with BOTH needles in front of it on the same side.',
  'phy-b-07-concave-lens':
    'Not that one — the concave lens must sit in FULL CONTACT against the convex lens on the stand, with needles on either side.',
  'phy-b-10-liquid-lens':
    'Not that one — the plane mirror lies FLAT on the base and the drop is spread evenly between the lens surface and the mirror, with the needle path centred on the lens.',
};

function buildSpecBundle(preset: OpticalBenchPreset, seed: number, mode: ApparatusContract['mode']): ObSpecBundle {
  switch (preset.labId) {
    case 'phy-b-05-convex-lens':
      return { kind: 'convex', data: generateConvexSpec(seed, mode) };
    case 'phy-b-06-concave-mirror':
      return { kind: 'mirror', data: generateMirrorSpec(seed, mode) };
    case 'phy-b-07-concave-lens':
      return { kind: 'concave', data: generateConcaveSpec(seed, mode) };
    default:
      return { kind: 'liquid', data: generateLiquidSpec(seed, mode) };
  }
}

function pickVivaFor(preset: OpticalBenchPreset, seed: number): OpticalBenchVivaPrompt {
  switch (preset.vivaPoolId) {
    case 'convex':
      return pickConvexViva(seed);
    case 'mirror':
      return pickMirrorViva(seed);
    case 'concave':
      return pickConcaveViva(seed);
    default:
      return pickLiquidViva(seed);
  }
}

function arrangementOrderFor(preset: OpticalBenchPreset, seed: number): string[] {
  switch (preset.labId) {
    case 'phy-b-05-convex-lens':
      return [...clArrangementOrder(seed)];
    case 'phy-b-06-concave-mirror':
      return [...mirArrangementOrder(seed)];
    case 'phy-b-07-concave-lens':
      return [...cclArrangementOrder(seed)];
    default:
      return [...llArrangementOrder(seed)];
  }
}

function rawCell(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function formatOpticalFitLabel(slope: number, intercept: number): string {
  const slopeText = Number.isFinite(slope) ? slope.toFixed(2).replace('-', '−') : '0.00';
  const absIntercept = Math.abs(Number.isFinite(intercept) ? intercept : 0);
  const sign = intercept < -0.00005 ? '−' : '+';
  return 'Best fit: 1/v = ' + slopeText + '·(1/u) ' + sign + ' ' + absIntercept.toFixed(4);
}

function formatOpticalSlopeLabel(intercept: number): string {
  if (!Number.isFinite(intercept) || !(intercept > 0)) return 'Intercept 1/f ≈ —';
  const f = 1 / intercept;
  return 'Intercept 1/f ≈ ' + intercept.toFixed(4) + ' cm⁻¹ · f ≈ ' + f.toFixed(1) + ' cm';
}

function formatSignedCm(value: number): string {
  if (!Number.isFinite(value)) return '0.0 cm';
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0) return '0.0 cm';
  return (rounded > 0 ? '+' : '') + rounded.toFixed(1) + ' cm';
}

/** Shared inline micro-step coach strip (hidden strictly in Exam Test and Watch How). */
function CoachStrip({ coach }: { coach: CoachEngineController }) {
  return (
    <div className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="mango">{coach.view.badge}</Badge>
          {coach.view.total > 0 ? (
            <span className="mono-num text-xs font-bold text-ink-3">
              Step {coach.view.stepNumber} / {coach.view.total}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            sfx={false}
            disabled={!coach.view.canGoBack}
            onClick={() => {
              playSfx('whoosh-snap');
              coach.back();
            }}
            aria-label="Previous coach step"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            sfx={false}
            disabled={!coach.view.canAdvance || coach.view.stepNumber >= coach.view.total}
            onClick={() => {
              playSfx('whoosh-snap');
              coach.next();
            }}
            aria-label="Next coach step"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          {coach.view.clueCount > 0 ? (
            <Button
              variant={coach.view.showClue ? 'mango' : 'soft'}
              size="sm"
              sfx={false}
              onClick={() => coach.escalateClue()}
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              Clue
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-sm font-bold leading-relaxed text-ink">
        <PunchText text={coach.view.text} />
      </p>
      {coach.view.showClue && coach.view.clueText ? (
        <p className="mt-2 rounded-btn border-2 border-rim bg-mango/40 px-3 py-2 text-xs font-semibold leading-relaxed text-ink">
          {coach.view.clueText}
        </p>
      ) : null}
    </div>
  );
}

/** Guided-only distant-object rough-focus screen (never rendered in Exam Test). */
function DistantScreen({
  isMirror,
  focusCm,
  active,
  disabled,
  highlighted,
  onToggle,
}: {
  isMirror: boolean;
  focusCm: number;
  active: boolean;
  disabled: boolean;
  highlighted: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      id="ob-distant-screen"
      className={
        'mt-3 flex flex-col gap-2 rounded-btn border-2 border-line bg-card p-3 ' +
        (highlighted ? COACH_HIGHLIGHT : '')
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          id="ob-distant-toggle"
          variant={active ? 'mango' : 'secondary'}
          size="sm"
          sfx={false}
          disabled={disabled}
          aria-pressed={active}
          onClick={onToggle}
        >
          <Sun className="h-4 w-4" aria-hidden="true" />
          {active ? 'Hide distant-object screen' : 'Distant-object rough focus'}
        </Button>
        <span className="text-xs font-semibold text-ink-2">
          Focus a distant object on the screen for a rough focal length
        </span>
      </div>
      {active ? (
        <div className="flex flex-wrap items-center gap-3">
          <svg
            viewBox="0 0 132 68"
            role="img"
            aria-label="Distant object focused to a sharp image on the screen"
            className="h-16 w-32 shrink-0"
          >
            <rect x={3} y={3} width={126} height={62} rx={10} fill="#FFF8F0" stroke="#1A1412" strokeWidth={3} />
            <path d="M 10 34 L 36 34" fill="none" stroke="#1A1412" strokeWidth={2.6} strokeLinecap="round" />
            <path d="M 36 34 L 30 28 M 36 34 L 30 40" fill="none" stroke="#1A1412" strokeWidth={2.4} strokeLinecap="round" />
            <text
              x={16}
              y={24}
              fill="#1A1412"
              fontSize="9"
              fontWeight="700"
              style={{ fontFamily: "'Fredoka', 'Nunito', sans-serif" }}
            >
              far object
            </text>
            {isMirror ? (
              <path
                d="M 84 14 Q 70 34 84 54 Q 78 34 84 14 Z"
                fill="#FFF4E6"
                stroke="#1A1412"
                strokeWidth={2.8}
                strokeLinejoin="round"
              />
            ) : (
              <ellipse cx={86} cy={34} rx={7} ry={18} fill="#FFF4E6" stroke="#1A1412" strokeWidth={2.8} />
            )}
            <line x1={100} y1={16} x2={100} y2={52} stroke="#1A1412" strokeWidth={2.6} strokeLinecap="round" />
            <circle cx={104} cy={34} r={4.2} fill="#FFD83B" stroke="#1A1412" strokeWidth={2} />
            <text
              x={112}
              y={62}
              textAnchor="middle"
              fill="#1A1412"
              fontSize="8.5"
              fontWeight="700"
              style={{ fontFamily: "'Fredoka', 'Nunito', sans-serif" }}
            >
              screen
            </text>
          </svg>
          <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-ink">
            {isMirror
              ? 'Distant object → sharp inverted image on the screen at ' +
                focusCm.toFixed(1) +
                ' cm in front of the mirror: rough f ≈ ' +
                focusCm.toFixed(1) +
                ' cm. Keep every object distance beyond that.'
              : 'Distant object → sharp image on the screen at ' +
                focusCm.toFixed(1) +
                ' cm from the lens stand: rough f ≈ ' +
                focusCm.toFixed(1) +
                ' cm. Place the object needle beyond 2F.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ========================================================================== */
/* Optical Bench session (serves all four needle-bench presets)               */
/* ========================================================================== */

function OpticalBenchSession({
  preset,
  labId,
  mode,
  seed,
  imperfections,
  sessionReadings,
  onRecordReading,
  onSubmitAttempt,
  onCoachEvent,
  onActionEvent,
  onAutoDemoStateChange,
  demoStepIndex = 0,
}: ApparatusContract & { preset: OpticalBenchPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';
  const isMirror = preset.benchVariant === 'mirror';
  const isCombination = preset.benchVariant === 'combination';
  const standCm = preset.element.standCm;
  const objMaxCm = standCm;
  const imgMinCm = isMirror ? 0 : standCm;
  const imgMaxCm = isMirror ? 140 : 150;
  const imgSide = isMirror ? -1 : 1;

  const bundle = useMemo(() => buildSpecBundle(preset, seed, mode), [preset, seed, mode]);
  const chips = bundle.data.chips;
  const focusCm =
    bundle.kind === 'convex'
      ? bundle.data.fCm
      : bundle.kind === 'mirror'
        ? bundle.data.fCm
        : bundle.data.FCm;
  const trueIndexCm = useMemo(
    () => computeIndexCorrectionCm(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickVivaFor(preset, seed), [preset, seed]);
  const optionOrder = useMemo(() => arrangementOrderFor(preset, seed), [preset, seed]);
  const demoFrames = preset.demoFrames;

  const [objCm, setObjCm] = useState<number>(0);
  const [imgCm, setImgCm] = useState<number>(imgMinCm);
  const [eyeDeg, setEyeDeg] = useState<number>(() =>
    initialEyeOffsetDeg(seed, imperfections.parallaxOffset),
  );
  const [indexInput, setIndexInput] = useState('');
  const [indexChecked, setIndexChecked] = useState(false);
  const [indexFeedback, setIndexFeedback] = useState<ReadingFormFeedback | null>(null);
  const [formulaChecks, setFormulaChecks] = useState<Record<string, boolean>>({});
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [arrangementFeedback, setArrangementFeedback] = useState<ReadingFormFeedback | null>(null);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<ReadingFormFeedback | null>(null);
  const [loggedEntries, setLoggedEntries] = useState<TrackedObRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SubmittedState | null>(null);
  const [distantActive, setDistantActive] = useState(false);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the bench state is derived from demoStepIndex
  // during render (no internal timer, no effect-setState), so Prev / Next / Play move the bench.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];
  const effectiveObjCm = isDemo ? clampRailCm(demoFrame.objectCm, 0, objMaxCm) : objCm;
  const effectiveImgCm = isDemo ? clampRailCm(demoFrame.imageCm, imgMinCm, imgMaxCm) : imgCm;
  const effectiveEyeDeg = isDemo ? clampEyeDeg(demoFrame.eyeDeg) : eyeDeg;
  const effectiveTrial = isDemo ? Math.min(TRIAL_COUNT, Math.max(1, demoFrame.chip)) : activeTrial;
  const effectiveDistant = isDemo ? false : distantActive;

  // Live truth at the current bench setting (never rendered before submission).
  const liveUCm = standCm - effectiveObjCm;
  const liveVTrueCm = realImageDistanceCm(liveUCm, focusCm);
  const liveVImgCm = imgSide * (effectiveImgCm - standCm);
  const liveGapMm = obParallaxGapMm(liveVImgCm, liveVTrueCm, effectiveEyeDeg);

  // Keep grading entries synced if the student deletes or clears rows in the Observations tab.
  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

  // Report the Watch How frame (index, total, caption) so AutoDemoBar + CoachBar stay in sync.
  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemoIndex,
      totalSteps: demoFrames.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= demoFrames.length - 1,
    });
  }, [isDemo, clampedDemoIndex, demoFrame, demoFrames.length, onAutoDemoStateChange]);

  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  // V-I style graph feed: Watch How charts the guided chips cumulatively; otherwise the
  // student's own logged table cells (1/u & 1/v for 05, u & v for 06).
  const graphPoints = useMemo<GraphPoint[]>(() => {
    const graph = preset.graph;
    if (!graph) return [];
    if (isDemo) {
      const upTo = Math.max(1, Math.min(TRIAL_COUNT, demoFrame.chip));
      return chips.slice(0, upTo).map((chip) =>
        graph.xKey === 'inv_u'
          ? { x: 1 / chip.uCm, y: 1 / chip.vCm }
          : { x: chip.uCm, y: chip.vCm },
      );
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const xRaw = rawCell(record.values[graph.xKey]);
      const yRaw = rawCell(record.values[graph.yKey]);
      const x = bundle.kind === 'convex' ? parseReciprocalCmInput(xRaw) : parseReadingInUnit(xRaw, 'cm');
      const y = bundle.kind === 'convex' ? parseReciprocalCmInput(yRaw) : parseReadingInUnit(yRaw, 'cm');
      if (x !== null && y !== null) points.push({ x, y });
    }
    return points;
  }, [preset.graph, isDemo, demoFrame.chip, chips, sessionReadings, bundle.kind]);

  const wantsBestFit = preset.graph?.bestFit === true;
  const showBestFit = wantsBestFit && !(isExam && submittedResult === null);
  const graphFit = useMemo(
    () => (wantsBestFit ? leastSquaresFit(graphPoints) : null),
    [wantsBestFit, graphPoints],
  );
  const fitLabel =
    showBestFit && graphFit ? formatOpticalFitLabel(graphFit.slope, graphFit.intercept) : undefined;
  const slopeLabel =
    showBestFit && graphFit ? formatOpticalSlopeLabel(graphFit.intercept) : undefined;

  // Guided-only parsed previews from the student's own typed cells.
  const previewPills = useMemo(() => {
    const pills: string[] = [];
    if (bundle.kind === 'convex') {
      const u = parseReadingInUnit(logValues.u ?? '', 'cm');
      const v = parseReadingInUnit(logValues.v ?? '', 'cm');
      const invU = parseReciprocalCmInput(logValues.inv_u ?? '');
      const invV = parseReciprocalCmInput(logValues.inv_v ?? '');
      if (u !== null) pills.push('u = ' + Number(u.toPrecision(5)) + ' cm');
      if (v !== null) pills.push('v = ' + Number(v.toPrecision(5)) + ' cm');
      if (invU !== null) pills.push('1/u = ' + Number(invU.toPrecision(4)) + ' cm⁻¹');
      if (invV !== null) pills.push('1/v = ' + Number(invV.toPrecision(4)) + ' cm⁻¹');
      if (u !== null && v !== null) {
        const f = focalFromReadingsCm(u, v);
        if (f > 0) pills.push('f = uv/(u+v) = ' + f.toFixed(2) + ' cm');
      }
    } else if (bundle.kind === 'mirror') {
      const u = parseReadingInUnit(logValues.u ?? '', 'cm');
      const v = parseReadingInUnit(logValues.v ?? '', 'cm');
      const focal = parseReadingInUnit(logValues.focal ?? '', 'cm');
      if (u !== null) pills.push('u = ' + Number(u.toPrecision(5)) + ' cm');
      if (v !== null) pills.push('v = ' + Number(v.toPrecision(5)) + ' cm');
      if (focal !== null) pills.push('f = ' + Number(focal.toPrecision(5)) + ' cm');
      if (u !== null && v !== null) {
        const f = focalFromReadingsCm(u, v);
        if (f > 0) pills.push('f = uv/(u+v) = ' + f.toFixed(2) + ' cm');
      }
    } else {
      const f1 = parseReadingInUnit(logValues.f1 ?? '', 'cm');
      const F = parseReadingInUnit(logValues.F ?? '', 'cm');
      const f2 = parseReadingInUnit(logValues.f2 ?? '', 'cm');
      if (f1 !== null) pills.push('f₁ = ' + Number(f1.toPrecision(5)) + ' cm');
      if (F !== null) pills.push('F = ' + Number(F.toPrecision(5)) + ' cm');
      if (f2 !== null) pills.push('f₂ = ' + Number(f2.toPrecision(5)) + ' cm');
      if (f1 !== null && F !== null) {
        const expectedF2 = f2SignedFromCombination(f1, F);
        if (expectedF2 !== 0) pills.push('f₁F/(f₁ − F) = ' + expectedF2.toFixed(1) + ' cm');
      }
      if (bundle.kind === 'liquid') {
        const n = parseDimensionlessInput(logValues.n ?? '');
        if (n !== null) pills.push('n = ' + n.toFixed(3));
      }
    }
    return pills;
  }, [bundle, logValues]);

  const handleObjChange = (cm: number) => {
    if (isDemo) return;
    setObjCm(clampRailCm(cm, 0, objMaxCm));
  };

  const handleImgChange = (cm: number) => {
    if (isDemo) return;
    setImgCm(clampRailCm(cm, imgMinCm, imgMaxCm));
  };

  const nudgeObj = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setObjCm((current) => clampRailCm(current + delta, 0, objMaxCm));
  };

  const nudgeImg = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setImgCm((current) => clampRailCm(current + delta, imgMinCm, imgMaxCm));
  };

  const handleEyeChange = (deg: number) => {
    if (isDemo) return;
    setEyeDeg(clampEyeDeg(deg));
  };

  const signalSetupIfReady = (nextIndexChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextIndexChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleSaveIndex = () => {
    if (isDemo) return;
    const entered = parseIndexInput(indexInput);
    if (isExam) {
      // Exam Test: save silently for grading, never leak the bench value.
      setIndexChecked(true);
      playSfx('tactile-clack');
      setIndexFeedback({ tone: 'ok', text: 'Index correction saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setIndexFeedback({
        tone: 'bad',
        text: 'Type the bench index correction in centimetres, like 0.0 cm.',
      });
      return;
    }
    if (Math.abs(entered - trueIndexCm) <= 0.1 + 1e-9) {
      setIndexChecked(true);
      playSfx('ding-sparkle');
      setIndexFeedback({
        tone: 'ok',
        text: 'Bench index correction (' + formatSignedCm(trueIndexCm) + ') confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check the bench index correction — the clean bench reads 0.0 cm.');
    setIndexFeedback({
      tone: 'bad',
      text: 'Not quite — read the bench index correction at the upright mark; the clean bench sits at rest.',
    });
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === preset.arrangementOptions.correctId;
    setArrangementVerified(correct);
    if (correct) {
      // The wrong-arrangement pill is cleared the moment the correct option is tapped.
      setArrangementFeedback(null);
    }
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupIfReady(indexChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_arrangement');
      setArrangementFeedback({ tone: 'bad', text: ARRANGEMENT_WRONG_TEXT[preset.labId] });
    }
  };

  const snapObjectToChip = (trial: number) => {
    const chip = chips[trial - 1];
    if (chip) setObjCm(clampRailCm(standCm - chip.uCm, 0, objMaxCm));
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    snapObjectToChip(next);
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    snapObjectToChip(next);
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    const cleaned: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(next)) {
      if (value === true) cleaned[key] = true;
    }
    setFormulaChecks(cleaned);
  };

  /** Guided row feedback against the live bench (never called in Exam Test). */
  const guidedRowFeedback = (raw: Record<string, string>): { ok: boolean; message: string } => {
    const parkedOk =
      liveVTrueCm > 0 && Math.abs(liveVImgCm - liveVTrueCm) <= OB_STEP_CM + 1e-9;
    if (!parkedOk) {
      return {
        ok: false,
        message:
          'Saved row, but the parallax is not gone yet — swing the eye and slide the image needle until the relative shift vanishes at every angle.',
      };
    }
    if (bundle.kind === 'convex' || bundle.kind === 'mirror') {
      const u = parseReadingInUnit(raw.u ?? '', 'cm');
      const v = parseReadingInUnit(raw.v ?? '', 'cm');
      const uOk = u !== null && Math.abs(u - liveUCm) <= OB_STEP_CM + 1e-9;
      const vOk = v !== null && Math.abs(v - liveVTrueCm) <= OB_STEP_CM + 1e-9;
      if (!uOk) {
        return {
          ok: false,
          message:
            'Saved row, but u should be the distance from the ' +
            (isMirror ? 'mirror stand' : 'lens stand') +
            ' to the object needle (±0.1 cm).',
        };
      }
      if (!vOk) {
        return {
          ok: false,
          message:
            'Saved row, but v should be the no-parallax distance from the ' +
            (isMirror ? 'mirror stand' : 'lens stand') +
            ' to the image needle (±0.1 cm).',
        };
      }
      if (bundle.kind === 'convex') {
        const invU = parseReciprocalCmInput(raw.inv_u ?? '');
        const invV = parseReciprocalCmInput(raw.inv_v ?? '');
        const invUOk = invU !== null && u !== null && Math.abs(invU - 1 / u) <= 1e-4 + 1e-12;
        const invVOk = invV !== null && v !== null && Math.abs(invV - 1 / v) <= 1e-4 + 1e-12;
        if (!invUOk || !invVOk) {
          return {
            ok: false,
            message: 'Saved row, but 1/u and 1/v should be computed from your own u and v cells.',
          };
        }
      } else {
        const focal = parseReadingInUnit(raw.focal ?? '', 'cm');
        const expected = focalFromReadingsCm(u ?? 0, v ?? 0);
        const focalOk =
          focal !== null && expected > 0 && Math.abs(focal - expected) <= 0.05 * expected + 1e-12;
        if (!focalOk) {
          return {
            ok: false,
            message: 'Saved row, but f = uv/(u + v) should agree with your own u and v cells (±5%).',
          };
        }
      }
      return { ok: true, message: '' };
    }
    const f1 = parseReadingInUnit(raw.f1 ?? '', 'cm');
    const F = parseReadingInUnit(raw.F ?? '', 'cm');
    const f2 = parseReadingInUnit(raw.f2 ?? '', 'cm');
    const badgeF1 = bundle.kind === 'concave' || bundle.kind === 'liquid' ? bundle.data.f1Cm : 0;
    if (f1 === null || Math.abs(f1 - badgeF1) > OB_STEP_CM + 1e-9) {
      return {
        ok: false,
        message: 'Saved row, but f₁ should be copied from the given-lens badge (±0.1 cm).',
      };
    }
    if (F === null || liveVTrueCm <= 0 || Math.abs(F - focusCm) > 0.02 * focusCm + 1e-9) {
      return {
        ok: false,
        message: 'Saved row, but F = uv/(u + v) from your scale readings should come to the combination focal length (±2%).',
      };
    }
    const expectedF2 = f1 !== null && F !== null ? f2SignedFromCombination(f1, F) : 0;
    const f2Ok =
      f2 !== null &&
      expectedF2 < 0 &&
      f2 < 0 &&
      Math.abs(f2 - expectedF2) <= 0.05 * Math.abs(expectedF2) + 1e-12;
    if (!f2Ok) {
      return {
        ok: false,
        message: 'Saved row, but f₂ = f₁F/(f₁ − F) must be NEGATIVE and agree with your own f₁ and F cells (±5%).',
      };
    }
    if (bundle.kind === 'liquid') {
      const n = parseDimensionlessInput(raw.n ?? '');
      const expectedN = f2 !== null && f2 !== 0 ? liquidRefractiveIndex(bundle.data.RCm, Math.abs(f2)) : 0;
      const nOk =
        n !== null && expectedN > 0 && Math.abs(n - expectedN) <= 0.05 * expectedN + 1e-12;
      if (!nOk) {
        return {
          ok: false,
          message: 'Saved row, but n = 1 + R/|f₂| should use the magnitude of your own f₂ cell (±5%).',
        };
      }
    }
    return { ok: true, message: '' };
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const keys = preset.observationKeys;
    const raw: Record<string, string> = {};
    let allFilled = true;
    for (const key of keys) {
      const value = (logValues[key] ?? '').trim();
      raw[key] = value;
      if (value === '') allFilled = false;
    }
    let parsedOk = allFilled;
    if (parsedOk) {
      if (bundle.kind === 'convex') {
        parsedOk =
          parseReadingInUnit(raw.u ?? '', 'cm') !== null &&
          parseReadingInUnit(raw.v ?? '', 'cm') !== null &&
          parseReciprocalCmInput(raw.inv_u ?? '') !== null &&
          parseReciprocalCmInput(raw.inv_v ?? '') !== null;
      } else if (bundle.kind === 'mirror') {
        parsedOk =
          parseReadingInUnit(raw.u ?? '', 'cm') !== null &&
          parseReadingInUnit(raw.v ?? '', 'cm') !== null &&
          parseReadingInUnit(raw.focal ?? '', 'cm') !== null;
      } else {
        parsedOk =
          parseReadingInUnit(raw.f1 ?? '', 'cm') !== null &&
          parseReadingInUnit(raw.F ?? '', 'cm') !== null &&
          parseReadingInUnit(raw.f2 ?? '', 'cm') !== null &&
          (bundle.kind === 'concave' || parseDimensionlessInput(raw.n ?? '') !== null);
      }
    }

    if (!allFilled || !parsedOk) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Fill every column with a readable value (with its unit) before logging.',
      });
      return;
    }

    const trialSlot = effectiveTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: ObRowTruth = {
      uCm: liveUCm,
      vCm: liveVTrueCm,
      imageParkCm: liveVImgCm,
    };
    const values: ObservationRecord['values'] = {};
    for (const key of keys) values[key] = raw[key] ?? '';

    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(labId + '-ob', trial, timestamp),
      labId,
      timestamp,
      values,
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedObRow[] = [
      ...activeLoggedEntries,
      { recordId: record.id, trialSlot, values: raw, truth },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((entry) => entry.trialSlot)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({ tone: 'ok', text: 'Trial ' + trialSlot + ' logged.' });
      setLogValues({});
      advanceTrial();
      return;
    }

    const feedback = guidedRowFeedback(raw);
    if (feedback.ok) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — the image needle is at no parallax and the row checks out. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({ tone: 'bad', text: feedback.message });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const entries = activeLoggedEntries;
    const truths = entries.map((entry) => entry.truth);
    const formula = formulaChecks;
    const enteredIndex = parseIndexInput(indexInput);
    const vivaCorrect =
      vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex;
    const trialTruths = entries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' u=' +
          entry.truth.uCm.toFixed(1) +
          ' cm v=' +
          entry.truth.vCm.toFixed(1) +
          ' cm park=' +
          entry.truth.imageParkCm.toFixed(1) +
          ' cm',
      )
      .join('; ');
    const baseMeta = {
      readingsLogged: sessionReadings.length,
      trueIndexCorrectionCm: trueIndexCm,
      trialTruths,
      attemptId: formatAttemptId(seed),
    };

    let result: ObGradeResult;
    let meta: Record<string, string | number>;

    if (bundle.kind === 'convex') {
      const rows: ConvexAttemptRow[] = entries.map((entry) => ({
        trialSlot: entry.trialSlot,
        uRaw: entry.values.u ?? '',
        vRaw: entry.values.v ?? '',
        invURaw: entry.values.inv_u ?? '',
        invVRaw: entry.values.inv_v ?? '',
      }));
      result = gradeConvexAttempt({
        spec: bundle.data,
        trueIndexCorrectionCm: trueIndexCm,
        formulaFlags: {
          inverseLens: formula.inverseLens === true,
          focalMagnitude: formula.focalMagnitude === true,
          magnificationFormula: formula.magnificationFormula === true,
          invGraphIntercept: formula.invGraphIntercept === true,
          noParallaxPrinciple: formula.noParallaxPrinciple === true,
        },
        arrangementVerified,
        enteredIndexCorrectionCm: enteredIndex,
        rows,
        truths,
        meanF: resultValues.meanF ?? '',
        graphF: resultValues.graphF ?? '',
        magnification: resultValues.magnification ?? '',
        vivaCorrect,
      });
      meta = { ...baseMeta, trueFCm: bundle.data.fCm };
    } else if (bundle.kind === 'mirror') {
      const rows: MirrorAttemptRow[] = entries.map((entry) => ({
        trialSlot: entry.trialSlot,
        uRaw: entry.values.u ?? '',
        vRaw: entry.values.v ?? '',
        focalRaw: entry.values.focal ?? '',
      }));
      result = gradeMirrorAttempt({
        spec: bundle.data,
        trueIndexCorrectionCm: trueIndexCm,
        formulaFlags: {
          mirrorFormula: formula.mirrorFormula === true,
          focalMagnitude: formula.focalMagnitude === true,
          distantObject: formula.distantObject === true,
          crossing2f: formula.crossing2f === true,
          noParallaxPrinciple: formula.noParallaxPrinciple === true,
        },
        arrangementVerified,
        enteredIndexCorrectionCm: enteredIndex,
        rows,
        truths,
        meanF: resultValues.meanF ?? '',
        graphF: resultValues.graphF ?? '',
        vivaCorrect,
      });
      meta = { ...baseMeta, trueFCm: bundle.data.fCm };
    } else if (bundle.kind === 'concave') {
      const rows: ConcaveAttemptRow[] = entries.map((entry) => ({
        trialSlot: entry.trialSlot,
        f1Raw: entry.values.f1 ?? '',
        FRaw: entry.values.F ?? '',
        f2Raw: entry.values.f2 ?? '',
      }));
      result = gradeConcaveAttempt({
        spec: bundle.data,
        trueIndexCorrectionCm: trueIndexCm,
        formulaFlags: {
          contactPower: formula.contactPower === true,
          f2Formula: formula.f2Formula === true,
          outOfContact: formula.outOfContact === true,
          convexAid: formula.convexAid === true,
          noParallaxPrinciple: formula.noParallaxPrinciple === true,
        },
        arrangementVerified,
        enteredIndexCorrectionCm: enteredIndex,
        rows,
        truths,
        meanF2: resultValues.meanF2 ?? '',
        meanF: resultValues.meanF ?? '',
        vivaCorrect,
      });
      meta = {
        ...baseMeta,
        trueF1Cm: bundle.data.f1Cm,
        trueF2SignedCm: bundle.data.f2SignedCm,
        trueFCm: bundle.data.FCm,
      };
    } else {
      const rows: LiquidAttemptRow[] = entries.map((entry) => ({
        trialSlot: entry.trialSlot,
        f1Raw: entry.values.f1 ?? '',
        FRaw: entry.values.F ?? '',
        f2Raw: entry.values.f2 ?? '',
        nRaw: entry.values.n ?? '',
      }));
      result = gradeLiquidAttempt({
        spec: bundle.data,
        trueIndexCorrectionCm: trueIndexCm,
        formulaFlags: {
          contactPower: formula.contactPower === true,
          f2Formula: formula.f2Formula === true,
          refractiveIndex: formula.refractiveIndex === true,
          planoConcave: formula.planoConcave === true,
          autoCollimation: formula.autoCollimation === true,
        },
        arrangementVerified,
        enteredIndexCorrectionCm: enteredIndex,
        rows,
        truths,
        meanF: resultValues.meanF ?? '',
        meanF2: resultValues.meanF2 ?? '',
        n: resultValues.n ?? '',
        vivaCorrect,
      });
      meta = {
        ...baseMeta,
        trueF1Cm: bundle.data.f1Cm,
        trueRCm: bundle.data.RCm,
        trueF2SignedCm: bundle.data.f2SignedCm,
        trueFCm: bundle.data.FCm,
        trueN: bundle.data.n,
      };
    }

    setSubmittedResult({ kind: bundle.kind, result });
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta,
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'ob-bench-svg';
  const badges = buildSupplyBadges(preset, {
    f1Cm:
      bundle.kind === 'concave' || bundle.kind === 'liquid' ? bundle.data.f1Cm : undefined,
    RCm: bundle.kind === 'liquid' ? bundle.data.RCm : undefined,
  });
  const standBadge =
    (isMirror ? 'Mirror stand · ' : 'Lens stand · ') + standCm.toFixed(1) + ' cm';
  const resultBadge =
    bundle.kind === 'concave'
      ? 'Given convex lens f₁ = ' + bundle.data.f1Cm.toFixed(1) + ' cm'
      : bundle.kind === 'liquid'
        ? 'f₁ = ' +
          bundle.data.f1Cm.toFixed(1) +
          ' cm · R = ' +
          bundle.data.RCm.toFixed(1) +
          ' cm'
        : 'Rail 150 cm · LC 0.1 cm';
  const showDistant = !isExam && !isCombination;

  let revealLine: string | null = null;
  if (submittedResult) {
    if (submittedResult.kind === 'convex') {
      const tv = (submittedResult.result as ConvexGradeResult).trueValues;
      revealLine =
        'True f = ' +
        tv.fCm.toFixed(1) +
        ' cm · 1/f = ' +
        tv.invFCm.toFixed(4) +
        ' cm⁻¹';
    } else if (submittedResult.kind === 'mirror') {
      const tv = (submittedResult.result as MirrorGradeResult).trueValues;
      revealLine =
        'True f = ' + tv.fCm.toFixed(1) + ' cm · u–v crossing 2f = ' + (2 * tv.fCm).toFixed(1) + ' cm';
    } else if (submittedResult.kind === 'concave') {
      const tv = (submittedResult.result as ConcaveGradeResult).trueValues;
      revealLine =
        'True f₁ = ' +
        tv.f1Cm.toFixed(1) +
        ' cm · F = ' +
        tv.FCm.toFixed(1) +
        ' cm · f₂ = ' +
        tv.f2SignedCm.toFixed(1) +
        ' cm';
    } else {
      const tv = (submittedResult.result as LiquidGradeResult).trueValues;
      revealLine =
        'True f₁ = ' +
        tv.f1Cm.toFixed(1) +
        ' cm · F = ' +
        tv.FCm.toFixed(1) +
        ' cm · f₂ = ' +
        tv.f2SignedCm.toFixed(1) +
        ' cm · n = ' +
        tv.n.toFixed(3);
    }
  }

  return (
    <div className="flex flex-col gap-4" data-ob-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG optical bench + needle controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-ink-2">
            {preset.element.label}
          </span>
          <span
            id="ob-stand-badge"
            className="mono-num inline-flex items-center rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 font-display text-xs font-semibold leading-5 text-[#1A1412]"
          >
            {standBadge}
          </span>
        </div>

        <div id="ob-bench-svg" className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}>
          <OpticalBenchSvg
            benchVariant={preset.benchVariant}
            elementVariant={preset.element.variant}
            standCm={standCm}
            objectCm={effectiveObjCm}
            imageCm={effectiveImgCm}
            eyeDeg={effectiveEyeDeg}
            examMode={isExam}
            disabled={isDemo}
            badges={badges}
            standLabel={standBadge}
            onObjectChange={handleObjChange}
            onImageChange={handleImgChange}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Object + image needle sliders (0.1 cm steps) and steppers */}
        <div className="mt-3 grid gap-3 border-t-2 border-line pt-3 sm:grid-cols-2">
          <div
            className={
              'flex flex-col gap-1.5 rounded-btn ' +
              (highlightTarget === 'ob-object-needle' ? COACH_HIGHLIGHT : '')
            }
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ob-object-slider" className="micro-label shrink-0">
                Object needle
              </label>
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveObjCm.toFixed(1)} cm
              </span>
            </div>
            <input
              id="ob-object-slider"
              type="range"
              min={0}
              max={objMaxCm}
              step={0.1}
              value={effectiveObjCm}
              disabled={isDemo}
              aria-label="Object needle position in centimetres"
              onChange={(e) => handleObjChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div
              id="ob-object-stepper"
              role="group"
              aria-label="Object needle stepper"
              className="flex flex-wrap items-center gap-1.5"
            >
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeObj(-1)}>
                −1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeObj(-0.1)}>
                −0.1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeObj(0.1)}>
                +0.1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeObj(1)}>
                +1 cm
              </Button>
            </div>
          </div>

          <div
            className={
              'flex flex-col gap-1.5 rounded-btn ' +
              (highlightTarget === 'ob-image-slider' ? COACH_HIGHLIGHT : '')
            }
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ob-image-slider" className="micro-label shrink-0">
                Image needle
              </label>
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveImgCm.toFixed(1)} cm
              </span>
            </div>
            <input
              id="ob-image-slider"
              type="range"
              min={imgMinCm}
              max={imgMaxCm}
              step={0.1}
              value={effectiveImgCm}
              disabled={isDemo}
              aria-label="Image needle position in centimetres"
              onChange={(e) => handleImgChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div
              id="ob-image-stepper"
              role="group"
              aria-label="Image needle stepper"
              className="flex flex-wrap items-center gap-1.5"
            >
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeImg(-1)}>
                −1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeImg(-0.1)}>
                −0.1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeImg(0.1)}>
                +0.1 cm
              </Button>
              <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeImg(1)}>
                +1 cm
              </Button>
            </div>
          </div>
        </div>

        {/* Guided/Watch-HOW-only distant-object rough-focus screen (ABSENT in Exam Test) */}
        {showDistant ? (
          <DistantScreen
            isMirror={isMirror}
            focusCm={focusCm}
            active={effectiveDistant}
            disabled={isDemo}
            highlighted={highlightTarget === 'ob-distant-screen'}
            onToggle={() => {
              if (isDemo) return;
              playSfx('tactile-clack');
              setDistantActive((value) => !value);
            }}
          />
        ) : null}
      </div>

      {/* Instrument panel: side-view parallax inset + eye-level control + alignment pill */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <ParallaxDials
          eyeDeg={effectiveEyeDeg}
          gapMm={liveGapMm}
          examMode={isExam}
          disabled={isDemo}
          highlightEye={highlightTarget === 'ob-eye-slider'}
          onEyeChange={handleEyeChange}
        />
      </div>

      {/* Embedded graph (05 with best fit, 06 points only, 07/10 have no graph) */}
      {preset.graph ? (
        <section
          id="ob-graph"
          aria-label="Graph of your logged readings"
          className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4"
        >
          <GraphPanel
            points={graphPoints}
            xLabel={preset.graph.xLabel}
            yLabel={preset.graph.yLabel}
            title={preset.graph.title}
            showBestFit={showBestFit}
            showPointLabels
            fitLabel={fitLabel}
            slopeLabel={slopeLabel}
            ariaLabel={
              showBestFit
                ? preset.graph.title + ' graph with best-fit line'
                : preset.graph.title + ' graph of your logged readings'
            }
          />
          {preset.benchVariant === 'mirror' ? (
            <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
              {isExam
                ? 'Points plot straight from your logged u and v readings.'
                : 'Points only — a straight line does not fit this curve. Where your own curve crosses the line u = v, u = v = 2f, so f = (crossing)/2.'}
            </p>
          ) : (
            <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
              {isExam
                ? 'Points plot straight from your logged 1/u and 1/v readings.'
                : 'The best-fit line has slope −1; both intercepts equal 1/f, so f = 1 / intercept.'}
            </p>
          )}
        </section>
      ) : null}

      {/* Setup, arrangement verify, formula checks, logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchIndexText={'Bench index correction: ' + formatSignedCm(trueIndexCm)}
        indexChecked={indexChecked}
        indexInput={indexInput}
        onIndexInputChange={setIndexInput}
        onSaveIndex={handleSaveIndex}
        indexFeedback={indexFeedback}
        formulaChecks={formulaChecks}
        onFormulaChecksChange={handleFormulaChange}
        optionOrder={optionOrder}
        arrangementChoice={arrangementChoice}
        onSelectArrangement={handleSelectArrangement}
        arrangementFeedback={arrangementFeedback}
        activeTrial={effectiveTrial}
        loggedSlots={loggedSlots}
        onSelectTrial={handleSelectTrial}
        fieldValues={logValues}
        onFieldChange={handleFieldChange}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        previewPills={previewPills}
        resultValues={resultValues}
        onResultChange={handleResultChange}
        resultBadge={resultBadge}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= TRIAL_COUNT}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">{revealLine}</p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {submittedResult.result.rowResults.map((verdict, index) => {
              const entry = activeLoggedEntries[index];
              return (
                <li
                  key={'verdict-' + index}
                  className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
                >
                  Trial {verdict.trialSlot}:{' '}
                  {verdict.ok ? 'OK' : verdict.reused ? 'chip reused' : 'check the row'}
                  {entry && !verdict.reused
                    ? ' · truth u = ' +
                      entry.truth.uCm.toFixed(1) +
                      ' cm, v = ' +
                      entry.truth.vCm.toFixed(1) +
                      ' cm, needle parked at v = ' +
                      entry.truth.imageParkCm.toFixed(1) +
                      ' cm'
                    : ''}
                </li>
              );
            })}
          </ul>
          <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
            <strong className="text-ink">Viva:</strong> {vivaPrompt.explanation}
          </p>
        </section>
      ) : null}
    </div>
  );
}

/* Three internal branches serving four presets (07 and 10 share CombinationBench). */

function LensBench(props: ApparatusContract & { preset: OpticalBenchPreset }) {
  return <OpticalBenchSession {...props} />;
}

function MirrorBench(props: ApparatusContract & { preset: OpticalBenchPreset }) {
  return <OpticalBenchSession {...props} />;
}

function CombinationBench(props: ApparatusContract & { preset: OpticalBenchPreset }) {
  return <OpticalBenchSession {...props} />;
}

/**
 * Keyed dispatcher: picks the preset bench branch for the lab
 * (convex lens / concave mirror / contact-and-liquid combination) and remounts atomically when
 * mode, seed, or resetSignal changes.
 */
function OpticalBenchInner(props: ApparatusContract) {
  const preset = getOpticalBenchPreset(props.labId);
  if (preset.benchVariant === 'lens') {
    return <LensBench {...props} preset={preset} />;
  }
  if (preset.benchVariant === 'mirror') {
    return <MirrorBench {...props} preset={preset} />;
  }
  return <CombinationBench {...props} preset={preset} />;
}

/** Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically. */
export default function OpticalBench(props: ApparatusContract) {
  return (
    <OpticalBenchInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { OpticalBench };
