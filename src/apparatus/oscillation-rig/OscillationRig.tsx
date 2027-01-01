import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import { leastSquaresFit, type GraphPoint } from '@/apparatus/shared/graphMath';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine, type CoachEngineController } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord, ReadingValue } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { OscillationSvg } from './OscillationSvg';
import { ReadingForm } from './ReadingForm';
import type { PendulumDemoFrame, SpringDemoFrame, StopwatchPhase } from './oscillationCoachSteps';
import { getOscillationPreset, type OscillationPreset } from './oscillationPresets';
import {
  LEARN_PENDULUM,
  LEARN_SPRING,
  MAX_PARALLAX_DEG,
  PEND_AMPLITUDE_MAX_DEG,
  PEND_AMPLITUDE_MIN_DEG,
  PEND_LENGTH_MAX_CM,
  PEND_LENGTH_MIN_CM,
  PEND_L_TOL_CM,
  PEND_TIME_TOL_S,
  PEND_T2_TOL_S2,
  PEND_T_TOL_S,
  SPRING_LOAD_MAX_G,
  SPRING_LOAD_MIN_G,
  SPRING_LOAD_STEP_G,
  SPRING_LOAD_TOL_G,
  SPRING_REST_POINTER_CM,
  SPRING_TIME_TOL_S,
  SPRING_X_TOL_CM,
  SPRING_T_TOL_S,
  STOPWATCH_ACCELERATION,
  STOPWATCH_OSC_COUNT,
  clampParallaxDeg,
  clampPendulumAmplitudeDeg,
  clampPendulumLengthCm,
  clampSpringLoadG,
  computeRestPointerErrorCm,
  computeStopwatchZeroErrorS,
  generatePendulumSpec,
  generateSpringSpec,
  gradePendulumAttempt,
  gradeSpringAttempt,
  initialParallaxDeg,
  parallaxShiftCm,
  parseGramsInput,
  parseReadingInUnit,
  parseSecondsInput,
  parseSquaredSecondsInput,
  pdArrangementOrder,
  pendulumPeriodS,
  pendulumTime10S,
  pendulumTSquared,
  pickPendulumViva,
  pickSpringViva,
  spArrangementOrder,
  springExtensionCm,
  springPeriodS,
  springTime10S,
  type PendulumAttemptRow,
  type PendulumFormulaChecks,
  type PendulumGradeResult,
  type PendulumRowTruth,
  type SpringAttemptRow,
  type SpringFormulaChecks,
  type SpringGradeResult,
  type SpringRowTruth,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/** Fixed real-time tick; each tick advances the virtual stopwatch by a fixed increment. */
const STOPWATCH_TICK_MS = 100;
const STOPWATCH_TICK_STEP_S = STOPWATCH_ACCELERATION * (STOPWATCH_TICK_MS / 1000);

const EMPTY_SPRING_FORMULAS: SpringFormulaChecks = {
  hookesFx: false,
  kFromLoad: false,
  periodMk: false,
  kOscFormula: false,
  hookePrinciple: false,
};

const EMPTY_PENDULUM_FORMULAS: PendulumFormulaChecks = {
  periodFormula: false,
  t2Line: false,
  gSlope: false,
  smallAngle: false,
  effectiveLength: false,
};

interface TrackedSpringRow {
  recordId: string;
  trialSlot: number;
  loadRaw: string;
  extensionRaw: string;
  time10Raw: string;
  periodRaw: string;
  truth: SpringRowTruth;
}

interface TrackedPendulumRow {
  recordId: string;
  trialSlot: number;
  lengthRaw: string;
  time10Raw: string;
  periodRaw: string;
  tSquaredRaw: string;
  truth: PendulumRowTruth;
}

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

function rawCell(value: ReadingValue | undefined): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function buildOscRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-osc', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

interface Feedback {
  tone: 'ok' | 'bad';
  text: string;
}

interface GatedStopwatchController {
  phase: StopwatchPhase;
  displayS: number;
  oscCount: number;
  start: (target10S: number) => void;
  stop: () => void;
  reset: () => void;
}

/**
 * The shared gated stopwatch. The interval only advances the cosmetic virtual clock;
 * the gate auto-freezes the display at round(true time10, 2) — a pure function of the
 * seeded truth, never a wall-clock reading — and an early Stop freezes whatever elapsed.
 */
function useGatedStopwatch(): GatedStopwatchController {
  const [phase, setPhase] = useState<StopwatchPhase>('idle');
  const [elapsedS, setElapsedS] = useState(0);
  const [frozenTime10S, setFrozenTime10S] = useState<number | null>(null);
  const [oscCount, setOscCount] = useState(0);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  // Clear any live interval on unmount.
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const displayS =
    phase === 'frozen' && frozenTime10S !== null
      ? frozenTime10S
      : phase === 'running'
        ? elapsedS
        : 0;

  return {
    phase,
    displayS,
    oscCount,
    start: (target10S: number) => {
      if (!Number.isFinite(target10S) || target10S <= 0) return;
      clearTimer();
      elapsedRef.current = 0;
      setElapsedS(0);
      setOscCount(0);
      setFrozenTime10S(null);
      setPhase('running');
      const perOsc = target10S / STOPWATCH_OSC_COUNT;
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += STOPWATCH_TICK_STEP_S;
        if (elapsedRef.current >= target10S) {
          // The gate freezes at the 10th completed oscillation on round(true time10, 2).
          clearTimer();
          setElapsedS(target10S);
          setFrozenTime10S(round2(target10S));
          setOscCount(STOPWATCH_OSC_COUNT);
          setPhase('frozen');
          return;
        }
        const count = perOsc > 0 ? Math.floor(elapsedRef.current / perOsc) : 0;
        setElapsedS(elapsedRef.current);
        setOscCount(Math.min(STOPWATCH_OSC_COUNT, Math.max(0, count)));
      }, STOPWATCH_TICK_MS);
    },
    stop: () => {
      if (phase !== 'running') return;
      clearTimer();
      setPhase('frozen');
      setFrozenTime10S(round2(elapsedRef.current));
    },
    reset: () => {
      clearTimer();
      elapsedRef.current = 0;
      setPhase('idle');
      setElapsedS(0);
      setFrozenTime10S(null);
      setOscCount(0);
    },
  };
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

/** Shared gated-stopwatch controls (Release & Time / Stop / Reset). */
function StopwatchControls({
  phase,
  displayS,
  oscCount,
  disabled,
  highlighted,
  onStart,
  onStop,
  onReset,
}: {
  phase: StopwatchPhase;
  displayS: number;
  oscCount: number;
  disabled: boolean;
  highlighted: boolean;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
}) {
  const status =
    phase === 'running'
      ? 'Timing ' + oscCount + '/' + STOPWATCH_OSC_COUNT + '…'
      : phase === 'frozen'
        ? 'Frozen at ' + displayS.toFixed(2) + ' s'
        : 'Watch at 0.00 s';
  return (
    <div
      id="osc-stopwatch-controls"
      role="group"
      aria-label="Gated stopwatch controls"
      className="flex flex-col gap-2 border-t-2 border-line pt-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          id="osc-stopwatch-start"
          variant="mango"
          size="sm"
          sfx={false}
          disabled={disabled || phase === 'running'}
          onClick={onStart}
          className={'min-h-11 ' + (highlighted ? COACH_HIGHLIGHT : '')}
        >
          Release &amp; Time
        </Button>
        <Button
          id="osc-stopwatch-stop"
          variant="secondary"
          size="sm"
          sfx={false}
          disabled={disabled || phase !== 'running'}
          onClick={onStop}
          className="min-h-11"
        >
          Stop
        </Button>
        <Button
          id="osc-stopwatch-reset"
          variant="secondary"
          size="sm"
          sfx={false}
          disabled={disabled}
          onClick={onReset}
          className="min-h-11"
        >
          Reset
        </Button>
        <span className="mono-num text-xs font-bold text-ink-2" role="status" aria-live="polite">
          {status}
        </span>
      </div>
      <p className="text-[11px] font-semibold leading-snug text-ink-2">
        Release the load and let the gate freeze the watch at the 10th completed oscillation — one
        full to-and-fro is one oscillation.
      </p>
    </div>
  );
}

/** Shared eye-level alignment slider (+/-20 degrees, the parallaxOffset affordance). */
function EyeLevelControl({
  eyeDeg,
  examMode,
  disabled,
  highlighted,
  onChange,
}: {
  eyeDeg: number;
  examMode: boolean;
  disabled: boolean;
  highlighted: boolean;
  onChange: (deg: number) => void;
}) {
  const handleEyeKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const step = event.shiftKey ? 5 : 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = eyeDeg + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = eyeDeg - step;
    else if (event.key === 'Home') next = 0;
    if (next === null) return;
    event.preventDefault();
    const clamped = clampParallaxDeg(next);
    if (clamped !== eyeDeg) {
      playSfx('tactile-clack');
      onChange(clamped);
    }
  };

  const eyeHint =
    eyeDeg === 0 ? 'Eye 0° — level with the pointer' : 'Eye ' + (eyeDeg > 0 ? '+' : '') + eyeDeg + '° — center it';

  return (
    <div
      id="osc-eye-level"
      className={
        'flex flex-col gap-1.5 rounded-btn border-2 border-line bg-card px-3 py-2 sm:flex-row sm:items-center sm:gap-3 ' +
        (highlighted ? COACH_HIGHLIGHT : '')
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <DragHandle
          label="Adjust eye level with arrow keys"
          orientation="horizontal"
          disabled={disabled}
          onKeyDown={handleEyeKeyDown}
        />
        {!examMode ? (
          <span className="mono-num rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412]">
            {eyeHint}
          </span>
        ) : (
          <span className="micro-label shrink-0">Eye level</span>
        )}
      </div>
      <input
        id="osc-eye-slider"
        type="range"
        min={-MAX_PARALLAX_DEG}
        max={MAX_PARALLAX_DEG}
        step={1}
        value={eyeDeg}
        disabled={disabled}
        aria-label="Eye level in degrees"
        onChange={(e) => onChange(clampParallaxDeg(Number(e.target.value)))}
        className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
      />
      {!examMode ? (
        <span className="mono-num shrink-0 text-xs font-bold text-ink">
          {eyeDeg > 0 ? '+' : ''}
          {eyeDeg}°
        </span>
      ) : null}
    </div>
  );
}

/* ========================================================================== */
/* HELICAL SPRING — load–extension and oscillation methods for k               */
/* ========================================================================== */

function SpringBench({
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
}: ApparatusContract & { preset: OscillationPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateSpringSpec(seed, mode), [seed, mode]);
  const trueZeroErrorCm = useMemo(
    () => computeRestPointerErrorCm(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickSpringViva(seed, mode, spec.k), [seed, mode, spec.k]);
  const arrangementOrder = useMemo(() => spArrangementOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly SpringDemoFrame[];
  const stopwatch = useGatedStopwatch();

  const [loadG, setLoadG] = useState<number>(() =>
    mode === 'exam' ? SPRING_LOAD_MIN_G : (spec.chips[0]?.loadG ?? SPRING_LOAD_MIN_G),
  );
  const [eyeDeg, setEyeDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroInput, setZeroInput] = useState('');
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroFeedback, setZeroFeedback] = useState<Feedback | null>(null);
  const [formulaChecks, setFormulaChecks] = useState<SpringFormulaChecks>(EMPTY_SPRING_FORMULAS);
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [arrangementFeedback, setArrangementFeedback] = useState<Feedback | null>(null);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<Feedback | null>(null);
  const [loggedEntries, setLoggedEntries] = useState<TrackedSpringRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SpringGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: bench state derives from demoStepIndex during
  // render (no internal timer, no effect-setState), so Prev / Next / Play move the bench.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const effectiveLoadG = isDemo ? clampSpringLoadG(demoFrame.loadG) : loadG;
  const effectivePhase: StopwatchPhase = isDemo ? demoFrame.stopwatch : stopwatch.phase;
  const effectiveDisplayS = isDemo
    ? demoFrame.stopwatch === 'frozen'
      ? (demoFrame.frozenTime10S ?? 0)
      : 0
    : stopwatch.displayS;
  const effectiveOscCount = isDemo
    ? demoFrame.stopwatch === 'frozen'
      ? STOPWATCH_OSC_COUNT
      : 0
    : stopwatch.oscCount;

  const appliedEyeDeg = isExam && !imperfections.parallaxOffset ? 0 : eyeDeg;

  // Live bench readouts (the sighting view — never an expected-value readout).
  const trueExtensionCm = springExtensionCm(effectiveLoadG, spec.k);
  const apparentPointerCm =
    SPRING_REST_POINTER_CM +
    trueZeroErrorCm +
    trueExtensionCm +
    parallaxShiftCm(appliedEyeDeg, SPRING_X_TOL_CM);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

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

  // Load-extension graph feed: Watch How charts the guided points cumulatively; otherwise
  // the student's own logged cells (extension in cm vs load in g wt).
  const graphPoints = useMemo<GraphPoint[]>(() => {
    if (isDemo) {
      const count = Math.max(1, Math.min(LEARN_SPRING.chips.length, demoFrame.chip));
      return LEARN_SPRING.chips.slice(0, count).map((chip) => ({ x: chip.xTrueCm, y: chip.loadG }));
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const x = parseReadingInUnit(rawCell(record.values.extension), 'cm');
      const y = parseGramsInput(rawCell(record.values.load));
      if (x !== null && y !== null) points.push({ x, y });
    }
    return points;
  }, [isDemo, demoFrame.chip, sessionReadings]);

  const showBestFit = !(isExam && submittedResult === null);
  const graphFit = useMemo(() => leastSquaresFit(graphPoints), [graphPoints]);
  const fitLabel =
    showBestFit && graphFit
      ? 'Best fit: load = ' +
        graphFit.slope.toFixed(2) +
        ' × extension ' +
        (graphFit.intercept < -0.005 ? '− ' : '+ ') +
        Math.abs(graphFit.intercept).toFixed(2)
      : undefined;
  const slopeLabel =
    showBestFit && graphFit ? 'Slope ≈ ' + graphFit.slope.toFixed(2) + ' g/cm' : undefined;

  // Guided-only parsed previews from the student's own typed cells.
  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const m = parseGramsInput(logValues.load ?? '');
    const x = parseReadingInUnit(logValues.extension ?? '', 'cm');
    const time10 = parseSecondsInput(logValues.time10 ?? '');
    const period = parseSecondsInput(logValues.period ?? '');
    if (m !== null) pills.push('m = ' + Number(m.toPrecision(6)) + ' g');
    if (x !== null) pills.push('x = ' + Number(x.toPrecision(6)) + ' cm');
    if (time10 !== null) pills.push('time10 = ' + Number(time10.toPrecision(6)) + ' s');
    if (time10 !== null && time10 > 0) {
      pills.push('time10 / 10 = ' + Number((time10 / 10).toPrecision(4)) + ' s');
    }
    if (period !== null) pills.push('T = ' + Number(period.toPrecision(6)) + ' s');
    return pills;
  }, [logValues]);

  const signalSetupIfReady = (nextZeroChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextZeroChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleLoadChange = (requested: number) => {
    if (isDemo) return;
    const next = clampSpringLoadG(requested);
    if (next !== loadG) {
      setLoadG(next);
      stopwatch.reset();
    }
  };

  const nudgeLoad = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    const next = clampSpringLoadG(loadG + delta);
    if (next !== loadG) {
      setLoadG(next);
      stopwatch.reset();
    }
  };

  const handleEyeChange = (deg: number) => {
    if (isDemo) return;
    setEyeDeg(clampParallaxDeg(deg));
  };

  const handleStart = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.start(springTime10S(effectiveLoadG, spec.k));
  };

  const handleStop = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.stop();
  };

  const handleResetStopwatch = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.reset();
  };

  const handleSaveZero = () => {
    if (isDemo) return;
    const entered = parseReadingInUnit(zeroInput, 'cm');
    if (isExam) {
      // Exam Test: save silently for grading, never leak the correct value.
      setZeroChecked(true);
      playSfx('tactile-clack');
      setZeroFeedback({ tone: 'ok', text: 'Zero saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setZeroFeedback({
        tone: 'bad',
        text: 'Type the pointer reading in centimetres, like 20.00 cm.',
      });
      return;
    }
    const trueZero = SPRING_REST_POINTER_CM + trueZeroErrorCm;
    if (Math.abs(entered - trueZero) <= SPRING_X_TOL_CM + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Resting pointer (' + trueZero.toFixed(2) + ' cm) confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — with the hanger alone, read the pointer on the mm scale at eye level and write it in centimetres.',
    });
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === preset.arrangementOptions.correctId;
    setArrangementVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      setArrangementFeedback({
        tone: 'ok',
        text: 'Arrangement verified — spring vertical on the rigid support, scale right beside the pointer.',
      });
      signalSetupIfReady(zeroChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_arrangement');
      setArrangementFeedback({
        tone: 'bad',
        text: 'Not that one — the spring hangs vertical from the rigid support and the metre scale sits right beside the pointer.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(6, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) {
      setLoadG(clampSpringLoadG(target.loadG));
      stopwatch.reset();
    }
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= 6) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) {
      setLoadG(clampSpringLoadG(target.loadG));
      stopwatch.reset();
    }
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      hookesFx: next.hookesFx === true,
      kFromLoad: next.kFromLoad === true,
      periodMk: next.periodMk === true,
      kOscFormula: next.kOscFormula === true,
      hookePrinciple: next.hookePrinciple === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const loadRaw = (logValues.load ?? '').trim();
    const extensionRaw = (logValues.extension ?? '').trim();
    const time10Raw = (logValues.time10 ?? '').trim();
    const periodRaw = (logValues.period ?? '').trim();
    const parsedLoad = parseGramsInput(loadRaw);
    const parsedX = parseReadingInUnit(extensionRaw, 'cm');
    const parsedTime10 = parseSecondsInput(time10Raw);
    const parsedPeriod = parseSecondsInput(periodRaw);

    if (
      loadRaw === '' ||
      extensionRaw === '' ||
      time10Raw === '' ||
      periodRaw === '' ||
      parsedLoad === null ||
      parsedX === null ||
      parsedTime10 === null ||
      parsedPeriod === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter the load, the extension, the time for 10 oscillations and the period before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: SpringRowTruth = {
      chip: trialSlot,
      loadG: effectiveLoadG,
      xTrueCm: trueExtensionCm,
      time10TrueS: springTime10S(effectiveLoadG, spec.k),
      periodTrueS: springPeriodS(effectiveLoadG, spec.k),
    };

    const record = buildOscRecord(labId, trial, {
      load: loadRaw,
      extension: extensionRaw,
      time10: time10Raw,
      period: periodRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedSpringRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        loadRaw,
        extensionRaw,
        time10Raw,
        periodRaw,
        truth,
      },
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

    // Guided Practice feedback against the live bench.
    const loadOk = Math.abs(parsedLoad - effectiveLoadG) <= SPRING_LOAD_TOL_G + 1e-9;
    const xOk = Math.abs(parsedX - truth.xTrueCm) <= SPRING_X_TOL_CM + 1e-9;
    const time10Ok = Math.abs(parsedTime10 - truth.time10TrueS) <= SPRING_TIME_TOL_S + 1e-9;
    const periodOk = Math.abs(parsedPeriod - truth.periodTrueS) <= SPRING_T_TOL_S + 1e-9;

    if (loadOk && xOk && time10Ok && periodOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — extension and timing match the bench. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but check the reading against the bench.';
      if (!loadOk) {
        text = 'Saved row, but the load cell should match the load dial (±1 g).';
      } else if (!xOk) {
        text =
          'Saved row, but extension = apparent pointer reading − resting pointer (±0.01 cm) — keep the eye level.';
      } else if (!time10Ok) {
        text = 'Saved row, but the time10 cell should be the frozen gate display (±0.01 s).';
      } else if (!periodOk) {
        text = 'Saved row, but T = time10 / 10 to three decimals (±0.001 s).';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: SpringAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      loadRaw: entry.loadRaw,
      extensionRaw: entry.extensionRaw,
      time10Raw: entry.time10Raw,
      periodRaw: entry.periodRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeSpringAttempt({
      spec,
      trueZeroErrorCm,
      formulaFlags: formulaChecks,
      arrangementVerified,
      enteredZeroCm: parseReadingInUnit(zeroInput, 'cm'),
      rows,
      truths,
      kLoadResult: resultValues.kLoad ?? '',
      kOscResult: resultValues.kOsc ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const perRowTruths = activeLoggedEntries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' m=' +
          entry.truth.loadG +
          ' g x=' +
          entry.truth.xTrueCm.toFixed(4) +
          ' cm time10=' +
          entry.truth.time10TrueS.toFixed(4) +
          ' s',
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: false,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueK: spec.k,
        trueZeroErrorCm,
        perRowTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'osc-bench-svg';

  return (
    <div className="flex flex-col gap-4" data-osc-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG spring + gated stopwatch + tactile controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div
          id="osc-bench-svg"
          data-osc-bench="true"
          className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}
        >
          <OscillationSvg
            benchVariant="spring"
            examMode={isExam}
            eyeDeg={appliedEyeDeg}
            stopwatchDisplayS={effectiveDisplayS}
            stopwatchPhase={effectivePhase}
            oscCount={effectiveOscCount}
            spring={{ loadG: effectiveLoadG, apparentPointerCm }}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        <div
          id="osc-sp-branch"
          className="mt-3 flex flex-col gap-3 border-t-2 border-line pt-3"
        >
          {/* Load dial + stepper + own-setting readout + examiner g badge */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span id="osc-sp-load-readout" className="mono-num text-sm font-bold text-ink">
                  Load m = {effectiveLoadG} g
                </span>
                {preset.supplyBadge ? (
                  <span
                    id="osc-sp-g-badge"
                    className="mono-num inline-flex items-center gap-1.5 rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 font-display text-xs font-semibold leading-5 text-[#1A1412]"
                  >
                    {preset.supplyBadge}
                  </span>
                ) : null}
              </div>
              <div
                id="osc-sp-load-stepper"
                role="group"
                aria-label="Load stepper"
                className="flex flex-wrap items-center gap-1.5"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo || effectiveLoadG <= SPRING_LOAD_MIN_G}
                  onClick={() => nudgeLoad(-SPRING_LOAD_STEP_G)}
                  className="min-h-11"
                >
                  −{SPRING_LOAD_STEP_G} g
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo || effectiveLoadG >= SPRING_LOAD_MAX_G}
                  onClick={() => nudgeLoad(SPRING_LOAD_STEP_G)}
                  className="min-h-11"
                >
                  +{SPRING_LOAD_STEP_G} g
                </Button>
              </div>
            </div>
            <input
              id="osc-sp-load-dial"
              type="range"
              min={SPRING_LOAD_MIN_G}
              max={SPRING_LOAD_MAX_G}
              step={SPRING_LOAD_STEP_G}
              value={effectiveLoadG}
              disabled={isDemo}
              aria-label="Suspended load in grams"
              onChange={(e) => handleLoadChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <p
              id="osc-sp-apparent-readout"
              className="mono-num rounded-btn border-2 border-line bg-elevated px-3 py-2 text-xs font-bold text-ink"
            >
              Apparent pointer reading:{' '}
              <strong className="text-sm">{apparentPointerCm.toFixed(2)} cm</strong>
              <span className="ml-1 font-semibold text-ink-2">
                (resting mark at {SPRING_REST_POINTER_CM.toFixed(2)} cm)
              </span>
            </p>
          </div>

          <StopwatchControls
            phase={effectivePhase}
            displayS={effectiveDisplayS}
            oscCount={effectiveOscCount}
            disabled={isDemo}
            highlighted={highlightTarget === 'osc-stopwatch-start'}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleResetStopwatch}
          />

          <EyeLevelControl
            eyeDeg={appliedEyeDeg}
            examMode={isExam}
            disabled={isDemo || isExam}
            highlighted={highlightTarget === 'osc-eye-slider'}
            onChange={handleEyeChange}
          />
        </div>
      </div>

      {/* Embedded load–extension graph — pills on in guided, off in active exam, on post-submit */}
      <section
        id="osc-sp-graph"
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
        <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
          {isExam
            ? 'Points plot straight from your own logged load and extension cells.'
            : "Read the slope in g per cm from your own points: the straight line shows Hooke's law, and k = 0.98 × slope N/m."}
        </p>
      </section>

      {/* Setup, arrangement verify, formula checks, logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={
          'Clean bench resting pointer: ' + (SPRING_REST_POINTER_CM + trueZeroErrorCm).toFixed(2) + ' cm'
        }
        zeroChecked={zeroChecked}
        zeroInput={zeroInput}
        onZeroInputChange={setZeroInput}
        onSaveZero={handleSaveZero}
        zeroFeedback={zeroFeedback}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        arrangementOrder={arrangementOrder}
        arrangementChoice={arrangementChoice}
        onSelectArrangement={handleSelectArrangement}
        arrangementFeedback={arrangementFeedback}
        activeTrial={activeTrial}
        loggedSlots={loggedSlots}
        onSelectTrial={handleSelectTrial}
        fieldValues={logValues}
        onFieldChange={handleFieldChange}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        previewPills={previewPills}
        resultValues={resultValues}
        onResultChange={handleResultChange}
        resultBadge={preset.supplyBadge ?? undefined}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= 6}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          id="osc-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <div id="osc-sp-reveal">
            <h3 className="font-display text-base font-bold text-ink">
              Reference Values &amp; Viva Explanation
            </h3>
            <p className="mt-1 text-xs font-semibold text-ink-2">
              True k ={' '}
              <strong className="mono-num text-ink">
                {submittedResult.trueValues.k.toFixed(1)} N/m
              </strong>
              {' · '}
              resting pointer ={' '}
              <strong className="mono-num text-ink">
                {(SPRING_REST_POINTER_CM + trueZeroErrorCm).toFixed(2)} cm
              </strong>
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {submittedResult.rowResults.map((verdict, index) => {
                const entry = activeLoggedEntries[index];
                return (
                  <li
                    key={'verdict-' + index}
                    className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
                  >
                    Trial {verdict.trialSlot}:{' '}
                    {verdict.ok
                      ? 'OK'
                      : verdict.reused
                        ? 'chip reused'
                        : !verdict.loadOk
                          ? 'check load'
                          : !verdict.extensionOk
                            ? 'check extension'
                            : !verdict.time10Ok
                              ? 'check time10'
                              : 'check period'}
                    {entry && !verdict.reused
                      ? ' · truth m = ' +
                        entry.truth.loadG +
                        ' g, x = ' +
                        entry.truth.xTrueCm.toFixed(2) +
                        ' cm, time10 = ' +
                        entry.truth.time10TrueS.toFixed(2) +
                        ' s'
                      : ''}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
              <strong className="text-ink">Viva:</strong> {vivaPrompt.explanation}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ========================================================================== */
/* SIMPLE PENDULUM — the L–T² graph for the acceleration due to gravity        */
/* ========================================================================== */

function PendulumBench({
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
}: ApparatusContract & { preset: OscillationPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generatePendulumSpec(seed, mode), [seed, mode]);
  const trueZeroErrorS = useMemo(
    () => computeStopwatchZeroErrorS(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(
    () => pickPendulumViva(seed, mode, spec.g),
    [seed, mode, spec.g],
  );
  const arrangementOrder = useMemo(() => pdArrangementOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly PendulumDemoFrame[];
  const stopwatch = useGatedStopwatch();

  const [lengthCm, setLengthCm] = useState<number>(() =>
    mode === 'exam' ? PEND_LENGTH_MIN_CM : (spec.chips[0]?.lengthCm ?? 70),
  );
  const [amplitudeDeg, setAmplitudeDeg] = useState<number>(8);
  const [eyeDeg, setEyeDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroInput, setZeroInput] = useState('');
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroFeedback, setZeroFeedback] = useState<Feedback | null>(null);
  const [formulaChecks, setFormulaChecks] = useState<PendulumFormulaChecks>(
    EMPTY_PENDULUM_FORMULAS,
  );
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [arrangementFeedback, setArrangementFeedback] = useState<Feedback | null>(null);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<Feedback | null>(null);
  const [loggedEntries, setLoggedEntries] = useState<TrackedPendulumRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<PendulumGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const effectiveLengthCm = isDemo ? clampPendulumLengthCm(demoFrame.lengthCm) : lengthCm;
  const effectiveAmplitudeDeg = isDemo
    ? clampPendulumAmplitudeDeg(demoFrame.amplitudeDeg)
    : amplitudeDeg;
  const effectivePhase: StopwatchPhase = isDemo ? demoFrame.stopwatch : stopwatch.phase;
  const effectiveDisplayS = isDemo
    ? demoFrame.stopwatch === 'frozen'
      ? (demoFrame.frozenTime10S ?? 0)
      : 0
    : stopwatch.displayS;
  const effectiveOscCount = isDemo
    ? demoFrame.stopwatch === 'frozen'
      ? STOPWATCH_OSC_COUNT
      : 0
    : stopwatch.oscCount;

  const appliedEyeDeg = isExam && !imperfections.parallaxOffset ? 0 : eyeDeg;

  // Live bench readouts (the sighting view — never an expected-value readout).
  const truePeriodS = pendulumPeriodS(effectiveLengthCm, spec.g);
  const trueTime10S = pendulumTime10S(effectiveLengthCm, spec.g);
  const trueTSquared = pendulumTSquared(effectiveLengthCm, spec.g);
  const apparentLengthCm = effectiveLengthCm + parallaxShiftCm(appliedEyeDeg, PEND_L_TOL_CM);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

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

  // L–T² graph feed: Watch How charts the guided points cumulatively; otherwise the
  // student's own logged cells (effective length in cm vs T² in s²).
  const graphPoints = useMemo<GraphPoint[]>(() => {
    if (isDemo) {
      const count = Math.max(1, Math.min(LEARN_PENDULUM.chips.length, demoFrame.chip));
      return LEARN_PENDULUM.chips
        .slice(0, count)
        .map((chip) => ({ x: chip.lengthCm, y: chip.tSquaredTrueS2 }));
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const x = parseReadingInUnit(rawCell(record.values.length), 'cm');
      const y = parseSquaredSecondsInput(rawCell(record.values.t_squared));
      if (x !== null && y !== null) points.push({ x, y });
    }
    return points;
  }, [isDemo, demoFrame.chip, sessionReadings]);

  const showBestFit = !(isExam && submittedResult === null);
  const graphFit = useMemo(() => leastSquaresFit(graphPoints), [graphPoints]);
  const fitLabel =
    showBestFit && graphFit
      ? 'Best fit: T² = ' +
        graphFit.slope.toFixed(3) +
        ' × L(cm) ' +
        (graphFit.intercept < -0.005 ? '− ' : '+ ') +
        Math.abs(graphFit.intercept).toFixed(2)
      : undefined;
  const slopeLabel =
    showBestFit && graphFit
      ? 'Slope ≈ ' + (graphFit.slope * 100).toFixed(2) + ' s²/m'
      : undefined;

  // Guided-only parsed previews from the student's own typed cells.
  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const l = parseReadingInUnit(logValues.length ?? '', 'cm');
    const time10 = parseSecondsInput(logValues.time10 ?? '');
    const period = parseSecondsInput(logValues.period ?? '');
    const t2 = parseSquaredSecondsInput(logValues.t_squared ?? '');
    if (l !== null) pills.push('L = ' + Number(l.toPrecision(6)) + ' cm');
    if (time10 !== null) pills.push('time10 = ' + Number(time10.toPrecision(6)) + ' s');
    if (time10 !== null && time10 > 0) {
      pills.push('time10 / 10 = ' + Number((time10 / 10).toPrecision(4)) + ' s');
    }
    if (period !== null) pills.push('T = ' + Number(period.toPrecision(6)) + ' s');
    if (period !== null) pills.push('T × T = ' + Number((period * period).toPrecision(4)) + ' s²');
    if (t2 !== null) pills.push('T² = ' + Number(t2.toPrecision(6)) + ' s²');
    return pills;
  }, [logValues]);

  const signalSetupIfReady = (nextZeroChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextZeroChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleLengthChange = (requested: number) => {
    if (isDemo) return;
    const next = clampPendulumLengthCm(requested);
    if (next !== lengthCm) {
      setLengthCm(next);
      stopwatch.reset();
    }
  };

  const nudgeLength = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    const next = clampPendulumLengthCm(lengthCm + delta);
    if (next !== lengthCm) {
      setLengthCm(next);
      stopwatch.reset();
    }
  };

  const handleAmplitudeChange = (requested: number) => {
    if (isDemo) return;
    setAmplitudeDeg(clampPendulumAmplitudeDeg(requested));
  };

  const handleEyeChange = (deg: number) => {
    if (isDemo) return;
    setEyeDeg(clampParallaxDeg(deg));
  };

  const handleStart = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.start(pendulumTime10S(effectiveLengthCm, spec.g));
  };

  const handleStop = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.stop();
  };

  const handleResetStopwatch = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    stopwatch.reset();
  };

  const handleSaveZero = () => {
    if (isDemo) return;
    const entered = parseSecondsInput(zeroInput);
    if (isExam) {
      // Exam Test: save silently for grading, never leak the correct value.
      setZeroChecked(true);
      playSfx('tactile-clack');
      setZeroFeedback({ tone: 'ok', text: 'Zero saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setZeroFeedback({ tone: 'bad', text: 'Type the stopwatch zero check in seconds, like 0.00 s.' });
      return;
    }
    if (Math.abs(entered - trueZeroErrorS) <= PEND_TIME_TOL_S + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Stopwatch zero (' + trueZeroErrorS.toFixed(2) + ' s) confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — reset the stopwatch and confirm it reads 0.00 s before the first timing.',
    });
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === preset.arrangementOptions.correctId;
    setArrangementVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      setArrangementFeedback({
        tone: 'ok',
        text: 'Arrangement verified — thread from the clamp stand, scale alongside, L measured to the centre of the bob.',
      });
      signalSetupIfReady(zeroChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_arrangement');
      setArrangementFeedback({
        tone: 'bad',
        text: 'Not that one — the effective length L runs from the suspension point to the centre of the bob, released at a small angle.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(6, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) {
      setLengthCm(clampPendulumLengthCm(target.lengthCm));
      stopwatch.reset();
    }
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= 6) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) {
      setLengthCm(clampPendulumLengthCm(target.lengthCm));
      stopwatch.reset();
    }
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      periodFormula: next.periodFormula === true,
      t2Line: next.t2Line === true,
      gSlope: next.gSlope === true,
      smallAngle: next.smallAngle === true,
      effectiveLength: next.effectiveLength === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const lengthRaw = (logValues.length ?? '').trim();
    const time10Raw = (logValues.time10 ?? '').trim();
    const periodRaw = (logValues.period ?? '').trim();
    const tSquaredRaw = (logValues.t_squared ?? '').trim();
    const parsedL = parseReadingInUnit(lengthRaw, 'cm');
    const parsedTime10 = parseSecondsInput(time10Raw);
    const parsedPeriod = parseSecondsInput(periodRaw);
    const parsedT2 = parseSquaredSecondsInput(tSquaredRaw);

    if (
      lengthRaw === '' ||
      time10Raw === '' ||
      periodRaw === '' ||
      tSquaredRaw === '' ||
      parsedL === null ||
      parsedTime10 === null ||
      parsedPeriod === null ||
      parsedT2 === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter the effective length, the time for 10 oscillations, the period and T² before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: PendulumRowTruth = {
      chip: trialSlot,
      lengthCm: effectiveLengthCm,
      time10TrueS: trueTime10S,
      periodTrueS: truePeriodS,
      tSquaredTrueS2: trueTSquared,
    };

    const record = buildOscRecord(labId, trial, {
      length: lengthRaw,
      time10: time10Raw,
      period: periodRaw,
      t_squared: tSquaredRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedPendulumRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        lengthRaw,
        time10Raw,
        periodRaw,
        tSquaredRaw,
        truth,
      },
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

    // Guided Practice feedback against the live bench.
    const lengthOk = Math.abs(parsedL - effectiveLengthCm) <= PEND_L_TOL_CM + 1e-9;
    const time10Ok = Math.abs(parsedTime10 - truth.time10TrueS) <= PEND_TIME_TOL_S + 1e-9;
    const periodOk = Math.abs(parsedPeriod - truth.periodTrueS) <= PEND_T_TOL_S + 1e-9;
    const t2Ok = Math.abs(parsedT2 - truth.tSquaredTrueS2) <= PEND_T2_TOL_S2 + 1e-9;

    if (lengthOk && time10Ok && periodOk && t2Ok) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — length and timing match the bench. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but check the reading against the bench.';
      if (!lengthOk) {
        text = 'Saved row, but L is the apparent bob-centre reading on the scale (±0.1 cm).';
      } else if (!time10Ok) {
        text = 'Saved row, but the time10 cell should be the frozen gate display (±0.01 s).';
      } else if (!periodOk) {
        text = 'Saved row, but T = time10 / 10 to three decimals (±0.001 s).';
      } else if (!t2Ok) {
        text = 'Saved row, but T² = T × T to three decimals (±0.003 s²).';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: PendulumAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      lengthRaw: entry.lengthRaw,
      time10Raw: entry.time10Raw,
      periodRaw: entry.periodRaw,
      tSquaredRaw: entry.tSquaredRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradePendulumAttempt({
      spec,
      trueZeroErrorS,
      formulaFlags: formulaChecks,
      arrangementVerified,
      enteredZeroS: parseSecondsInput(zeroInput),
      rows,
      truths,
      slopeResult: resultValues.slope ?? '',
      gResult: resultValues.gFromSlope ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const perRowTruths = activeLoggedEntries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' L=' +
          entry.truth.lengthCm +
          ' cm time10=' +
          entry.truth.time10TrueS.toFixed(4) +
          ' s T2=' +
          entry.truth.tSquaredTrueS2.toFixed(4) +
          ' s2',
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: false,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueG: spec.g,
        trueSlope: spec.slopeS2PerM,
        perRowTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'osc-bench-svg';

  return (
    <div className="flex flex-col gap-4" data-osc-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG pendulum + gated stopwatch + tactile controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div
          id="osc-bench-svg"
          data-osc-bench="true"
          className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}
        >
          <OscillationSvg
            benchVariant="pendulum"
            examMode={isExam}
            eyeDeg={appliedEyeDeg}
            stopwatchDisplayS={effectiveDisplayS}
            stopwatchPhase={effectivePhase}
            oscCount={effectiveOscCount}
            pendulum={{
              lengthCm: effectiveLengthCm,
              amplitudeDeg: effectiveAmplitudeDeg,
              apparentLengthCm,
            }}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        <div
          id="osc-pd-branch"
          className="mt-3 flex flex-col gap-3 border-t-2 border-line pt-3"
        >
          {/* Effective length dial + stepper + own-setting readout */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id="osc-pd-length-readout" className="mono-num text-sm font-bold text-ink">
                Effective length L = {effectiveLengthCm.toFixed(1)} cm
              </span>
              <div
                id="osc-pd-length-stepper"
                role="group"
                aria-label="Effective length stepper"
                className="flex flex-wrap items-center gap-1.5"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo || effectiveLengthCm <= PEND_LENGTH_MIN_CM}
                  onClick={() => nudgeLength(-5)}
                  className="min-h-11"
                >
                  −5 cm
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo || effectiveLengthCm <= PEND_LENGTH_MIN_CM}
                  onClick={() => nudgeLength(-1)}
                  className="min-h-11"
                >
                  −1 cm
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo}
                  onClick={() => nudgeLength(1)}
                  className="min-h-11"
                >
                  +1 cm
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  disabled={isDemo}
                  onClick={() => nudgeLength(5)}
                  className="min-h-11"
                >
                  +5 cm
                </Button>
              </div>
            </div>
            <input
              id="osc-pd-length-dial"
              type="range"
              min={PEND_LENGTH_MIN_CM}
              max={PEND_LENGTH_MAX_CM}
              step={1}
              value={effectiveLengthCm}
              disabled={isDemo}
              aria-label="Effective length in centimetres"
              onChange={(e) => handleLengthChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <p
              id="osc-pd-apparent-readout"
              className="mono-num rounded-btn border-2 border-line bg-elevated px-3 py-2 text-xs font-bold text-ink"
            >
              Apparent bob-centre reading:{' '}
              <strong className="text-sm">{apparentLengthCm.toFixed(1)} cm</strong>
            </p>
          </div>

          {/* Release-angle (amplitude) dial — cosmetic on the clean bench */}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="osc-pd-amplitude-dial" className="micro-label shrink-0">
                Release angle
              </label>
              <span className="mono-num text-xs font-bold text-ink">
                {effectiveAmplitudeDeg}°
              </span>
            </div>
            <input
              id="osc-pd-amplitude-dial"
              type="range"
              min={PEND_AMPLITUDE_MIN_DEG}
              max={PEND_AMPLITUDE_MAX_DEG}
              step={1}
              value={effectiveAmplitudeDeg}
              disabled={isDemo}
              aria-label="Release angle in degrees"
              onChange={(e) => handleAmplitudeChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
            />
            {!isExam && !isDemo && effectiveAmplitudeDeg > 10 ? (
              <p
                id="osc-pd-amplitude-note"
                role="status"
                aria-live="polite"
                className="rounded-btn border-2 border-rim bg-accent-soft px-3 py-2 text-xs font-bold text-accent-text"
              >
                Release angle {effectiveAmplitudeDeg}° is past the small-angle range — keep the swing
                under 10° so T = 2π√(L/g) holds. (The bench still times your release; the examiner
                only rewards the habit.)
              </p>
            ) : null}
          </div>

          <StopwatchControls
            phase={effectivePhase}
            displayS={effectiveDisplayS}
            oscCount={effectiveOscCount}
            disabled={isDemo}
            highlighted={highlightTarget === 'osc-stopwatch-start'}
            onStart={handleStart}
            onStop={handleStop}
            onReset={handleResetStopwatch}
          />

          <EyeLevelControl
            eyeDeg={appliedEyeDeg}
            examMode={isExam}
            disabled={isDemo || isExam}
            highlighted={highlightTarget === 'osc-eye-slider'}
            onChange={handleEyeChange}
          />
        </div>
      </div>

      {/* Embedded L–T² graph — pills on in guided, off in active exam, on post-submit */}
      <section
        id="osc-pd-graph"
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
        <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
          {isExam
            ? 'Points plot straight from your own logged length and T² cells.'
            : 'Points plot straight from your own logged cells — convert L to metre first: the slope is 4π²/g, so g = 4π² / slope.'}
        </p>
      </section>

      {/* Setup, arrangement verify, formula checks, logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Clean bench stopwatch zero: ' + trueZeroErrorS.toFixed(2) + ' s'}
        zeroChecked={zeroChecked}
        zeroInput={zeroInput}
        onZeroInputChange={setZeroInput}
        onSaveZero={handleSaveZero}
        zeroFeedback={zeroFeedback}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        arrangementOrder={arrangementOrder}
        arrangementChoice={arrangementChoice}
        onSelectArrangement={handleSelectArrangement}
        arrangementFeedback={arrangementFeedback}
        activeTrial={activeTrial}
        loggedSlots={loggedSlots}
        onSelectTrial={handleSelectTrial}
        fieldValues={logValues}
        onFieldChange={handleFieldChange}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        previewPills={previewPills}
        resultValues={resultValues}
        onResultChange={handleResultChange}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= 6}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          id="osc-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <div id="osc-pd-reveal">
            <h3 className="font-display text-base font-bold text-ink">
              Reference Values &amp; Viva Explanation
            </h3>
            <p className="mt-1 text-xs font-semibold text-ink-2">
              True g ={' '}
              <strong className="mono-num text-ink">
                {submittedResult.trueValues.g.toFixed(2)} m/s²
              </strong>
              {' · '}
              slope ={' '}
              <strong className="mono-num text-ink">
                {submittedResult.trueValues.slopeS2PerM.toFixed(4)} s²/m
              </strong>
              {' · '}
              stopwatch zero ={' '}
              <strong className="mono-num text-ink">{trueZeroErrorS.toFixed(2)} s</strong>
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {submittedResult.rowResults.map((verdict, index) => {
                const entry = activeLoggedEntries[index];
                return (
                  <li
                    key={'verdict-' + index}
                    className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
                  >
                    Trial {verdict.trialSlot}:{' '}
                    {verdict.ok
                      ? 'OK'
                      : verdict.reused
                        ? 'chip reused'
                        : !verdict.lengthOk
                          ? 'check length'
                          : !verdict.time10Ok
                            ? 'check time10'
                            : !verdict.periodOk
                              ? 'check period'
                              : 'check T²'}
                    {entry && !verdict.reused
                      ? ' · truth L = ' +
                        entry.truth.lengthCm +
                        ' cm, time10 = ' +
                        entry.truth.time10TrueS.toFixed(2) +
                        ' s, T² = ' +
                        entry.truth.tSquaredTrueS2.toFixed(3) +
                        ' s²'
                      : ''}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
              <strong className="text-ink">Viva:</strong> {vivaPrompt.explanation}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/**
 * Keyed dispatcher: picks the preset bench for the lab (spring default, pendulum)
 * and remounts atomically when mode, seed, or resetSignal changes.
 */
function OscillationRigInner(props: ApparatusContract) {
  const preset = getOscillationPreset(props.labId);
  if (preset.benchVariant === 'pendulum') {
    return <PendulumBench {...props} preset={preset} />;
  }
  return <SpringBench {...props} preset={preset} />;
}

/** Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically. */
export function OscillationRig(props: ApparatusContract) {
  return (
    <OscillationRigInner key={props.mode + ':' + props.seed + ':' + props.resetSignal} {...props} />
  );
}

export default OscillationRig;
