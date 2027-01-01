import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import { leastSquaresFit, type GraphPoint } from '@/apparatus/shared/graphMath';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine, type CoachEngineController } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord, ReadingValue } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { CircuitBenchSvg } from './CircuitBenchSvg';
import { MeterDials } from './MeterDials';
import { ReadingForm } from './ReadingForm';
import type {
  CircuitDemoFrame,
  DiodeDemoFrame,
  GalvanometerDemoFrame,
} from './circuitCoachSteps';
import { getCircuitPreset, type CircuitPreset } from './circuitPresets';
import {
  AMMETER_LC_MA,
  DIODE_PSU_MAX_V,
  GALV_LC_DIV,
  GALV_RBOX_MAX_OHMS,
  GALV_RBOX_MIN_OHMS,
  GALV_SHUNT_MAX_OHMS,
  GALV_SHUNT_MIN_OHMS,
  LEARN_DIODE,
  LEARN_WIRE,
  RHEOSTAT_MAX_OHMS,
  TRIAL_COUNT,
  VOLTMETER_LC_V,
  circuitOptionOrder,
  clampParallaxDeg,
  clampRBoxOhms,
  clampRheostatOhms,
  clampShuntOhms,
  computeDiodeZeroErrorUa,
  computeZeroErrorDiv,
  computeZeroErrorMa,
  currentAtA,
  diodeOperatingPoint,
  diodeOptionOrder,
  displayedReadings,
  formatSignedMa,
  galvanometerCurrentMa,
  galvanometerShuntCurrentMa,
  galvOptionOrder,
  generateDiodeSpec,
  generateGalvSpec,
  generateWire,
  gradeDiodeAttempt,
  gradeGalvanometerAttempt,
  gradeOhmsLawAttempt,
  halfDeflectionExactDiv,
  initialParallaxDeg,
  needleDeflectionDiv,
  parseCurrentA,
  parseDeflectionInput,
  parseReadingInUnit,
  parseVoltageV,
  parseZeroErrorInput,
  pickDiodeViva,
  pickGalvanometerViva,
  pickVivaPrompt,
  rheostatFloorOhms,
  voltageAcrossWire,
  composeResistivityInput,
  type CircuitFormulaChecks,
  type CircuitOptionId,
  type DiodeAttemptRow,
  type DiodeFormulaChecks,
  type DiodeGradeResult,
  type DiodeRowTruth,
  type GalvanometerAttemptRow,
  type GalvanometerFormulaChecks,
  type GalvanometerGradeResult,
  type GalvanometerRowTruth,
  type OhmsLawGradeResult,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

const EMPTY_FORMULAS: CircuitFormulaChecks = {
  ohmsLaw: false,
  slopeRule: false,
  resistivityFormulas: false,
  meanRule: false,
};

const EMPTY_GALV_FORMULAS: GalvanometerFormulaChecks = {
  seriesCurrent: false,
  halfRelation: false,
  halfCondition: false,
  figureOfMerit: false,
  ammeterShunt: false,
};

const EMPTY_DIODE_FORMULAS: DiodeFormulaChecks = {
  forwardEq: false,
  kneeDefinition: false,
  reverseSaturation: false,
  zenerRegulation: false,
  seriesResistance: false,
};

const FORWARD_METER_IDS = ['circuit-ammeter', 'circuit-voltmeter'];
const REVERSE_METER_IDS = ['circuit-reverse-voltmeter', 'circuit-microammeter'];

interface TrackedCircuitRow {
  recordId: string;
  trialSlot: number;
  currentRaw: string;
  voltageRaw: string;
  resistanceRaw: string;
  truthCurrentA: number;
  truthVoltageV: number;
}

interface TrackedGalvRow {
  recordId: string;
  trialSlot: number;
  resistanceRaw: string;
  shuntRaw: string;
  deflectionRaw: string;
  gRaw: string;
  truth: GalvanometerRowTruth;
}

interface TrackedDiodeRow {
  recordId: string;
  chip: number;
  vfRaw: string;
  ifRaw: string;
  vrRaw: string;
  irRaw: string;
  truth: DiodeRowTruth;
}

function buildCircuitRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-cb', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

function rawCell(value: ReadingValue | undefined): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function formatFitLabel(slope: number, intercept: number): string {
  const slopeText = Number.isFinite(slope) ? slope.toFixed(2) : '0.00';
  const absIntercept = Math.abs(Number.isFinite(intercept) ? intercept : 0);
  const sign = intercept < -0.005 ? '-' : '+';
  return 'Best fit: V = ' + slopeText + ' I ' + sign + ' ' + absIntercept.toFixed(2);
}

function formatZeroDiv(div: number): string {
  if (!Number.isFinite(div)) return '0 div';
  const rounded = Math.round(div);
  if (rounded === 0) return '0 div';
  return (rounded > 0 ? '+' : '') + rounded + ' div';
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

/* ========================================================================== */
/* OHM'S LAW — the original ohm's-law bench (unchanged render & grade path)  */
/* ========================================================================== */

function OhmsLawBench({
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
}: ApparatusContract & { preset: CircuitPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const wire = useMemo(() => generateWire(seed, mode), [seed, mode]);
  const trueR = wire.resistanceOhms;
  const trueZeroErrorMa = useMemo(
    () => computeZeroErrorMa(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickVivaPrompt(seed), [seed]);
  const optionOrder = useMemo(() => circuitOptionOrder(seed), [seed]);
  const floorOhms = useMemo(() => rheostatFloorOhms(trueR), [trueR]);
  const demoFrames = preset.demoFrames as readonly CircuitDemoFrame[];

  const [keyClosed, setKeyClosed] = useState(false);
  const [rheostatOhms, setRheostatOhms] = useState<number>(RHEOSTAT_MAX_OHMS);
  const [parallaxDeg, setParallaxDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroErrorInput, setZeroErrorInput] = useState('');
  const [zeroFeedback, setZeroFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<CircuitFormulaChecks>(EMPTY_FORMULAS);
  const [circuitChoice, setCircuitChoice] = useState<CircuitOptionId | null>(null);
  const [circuitVerified, setCircuitVerified] = useState(false);
  const [activeTrial, setActiveTrial] = useState(1);
  const [currentInput, setCurrentInput] = useState('');
  const [voltageInput, setVoltageInput] = useState('');
  const [resistanceInput, setResistanceInput] = useState('');
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedCircuitRow[]>([]);
  const [meanResistanceRaw, setMeanResistanceRaw] = useState('');
  const [areaRaw, setAreaRaw] = useState('');
  const [resistivityRaw, setResistivityRaw] = useState('');
  const [rhoUnit, setRhoUnit] = useState<'Ω·m' | 'Ω·cm'>('Ω·m');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<OhmsLawGradeResult | null>(null);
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
  const effectiveKeyClosed = isDemo ? demoFrame.keyClosed : keyClosed;
  const demoRheostatOhms = clampRheostatOhms(demoFrame.rheostatOhms, trueR);
  const effectiveRheostatOhms = isDemo ? demoRheostatOhms : rheostatOhms;

  // Live truth at the current bench setting (never shown before submission).
  const liveTruthCurrentA = effectiveKeyClosed ? currentAtA(effectiveRheostatOhms, trueR) : 0;
  const liveTruthVoltageV = effectiveKeyClosed
    ? voltageAcrossWire(liveTruthCurrentA, trueR)
    : 0;

  // In Exam Test without the parallax mess-up the eye stays pinned level so drags cannot
  // silently sabotage the attempt; guided practice lets students experiment with eye level.
  const appliedParallaxDeg = isExam && !imperfections.parallaxOffset ? 0 : parallaxDeg;
  const displayed = displayedReadings(
    { currentA: liveTruthCurrentA, voltageV: liveTruthVoltageV },
    trueZeroErrorMa,
    appliedParallaxDeg,
  );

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

  // Frame-change feedback only; bench values already come from demoStepIndex during render.
  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  // V-I graph feed: Watch How charts the LEARN_WIRE points cumulatively; otherwise the
  // student's own logged table rows (parsed current in A, voltage in V).
  const graphPoints = useMemo<GraphPoint[]>(() => {
    if (isDemo) {
      return LEARN_WIRE.trials
        .slice(0, Math.max(0, Math.min(LEARN_WIRE.trials.length, demoFrame.graphPointCount)))
        .map((trial) => ({ x: trial.currentA, y: trial.voltageV }));
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const currentRaw = rawCell(record.values.current);
      const voltageRaw = rawCell(record.values.voltage);
      const x = parseCurrentA(currentRaw);
      const y = parseVoltageV(voltageRaw);
      if (x !== null && y !== null) points.push({ x, y });
    }
    return points;
  }, [isDemo, demoFrame.graphPointCount, sessionReadings]);

  const showBestFit = !(isExam && submittedResult === null);
  const graphFit = useMemo(() => leastSquaresFit(graphPoints), [graphPoints]);
  const fitLabel =
    showBestFit && graphFit ? formatFitLabel(graphFit.slope, graphFit.intercept) : undefined;
  const slopeLabel =
    showBestFit && graphFit ? 'Slope R ≈ ' + graphFit.slope.toFixed(2) + ' Ω' : undefined;

  // Guided-only parsed previews from the student's own typed cells.
  const previewPills = useMemo(() => {
    const previewI = parseCurrentA(currentInput);
    const previewV = parseVoltageV(voltageInput);
    const previewR = parseReadingInUnit(resistanceInput, 'Ω');
    const previewComputedR =
      previewI !== null && previewV !== null && previewI > 0 ? previewV / previewI : null;
    const pills: string[] = [];
    if (previewI !== null) pills.push('I = ' + Number(previewI.toPrecision(6)) + ' A');
    if (previewV !== null) pills.push('V = ' + Number(previewV.toPrecision(6)) + ' V');
    if (previewR !== null) pills.push('R = ' + Number(previewR.toPrecision(6)) + ' Ω');
    if (previewComputedR !== null) {
      pills.push('V / I = ' + Number(previewComputedR.toPrecision(4)) + ' Ω');
    }
    return pills;
  }, [currentInput, voltageInput, resistanceInput]);

  const setSafeRheostat = useCallback(
    (requestedOhms: number) => {
      if (isDemo) return;
      setRheostatOhms(clampRheostatOhms(requestedOhms, trueR));
    },
    [isDemo, trueR],
  );

  const nudgeRheostat = (deltaOhms: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setRheostatOhms((current) => clampRheostatOhms(current + deltaOhms, trueR));
  };

  const handleToggleKey = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setKeyClosed((value) => !value);
  };

  const handleRheostatKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDemo) return;
    const step = event.shiftKey ? 5 : 1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      nudgeRheostat(step);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      nudgeRheostat(-step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      playSfx('tactile-clack');
      setSafeRheostat(RHEOSTAT_MAX_OHMS);
    } else if (event.key === 'End') {
      event.preventDefault();
      playSfx('tactile-clack');
      setSafeRheostat(floorOhms);
    }
  };

  const handleParallaxChange = (deg: number) => {
    if (isDemo) return;
    setParallaxDeg(clampParallaxDeg(deg));
  };

  const signalSetupIfReady = (nextZeroChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextZeroChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleSaveZeroError = () => {
    if (isDemo) return;
    const entered = parseZeroErrorInput(zeroErrorInput);
    if (isExam) {
      // Exam Test: save silently for grading, never leak the correct value.
      setZeroChecked(true);
      playSfx('tactile-clack');
      setZeroFeedback({ tone: 'ok', text: 'Zero error saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setZeroFeedback({
        tone: 'bad',
        text: 'Type the ammeter zero error in mA with its sign, like +3 or -2.',
      });
      return;
    }
    if (effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('forgot_zero_check');
      setZeroFeedback({
        tone: 'bad',
        text: 'Open the plug key first — the ammeter zero is noted with no current flowing.',
      });
      return;
    }
    const diff = Math.abs(entered - trueZeroErrorMa);
    const signFlipped =
      trueZeroErrorMa !== 0 &&
      diff > 1e-9 &&
      Math.abs(entered + trueZeroErrorMa) <= 1 + 1e-9;
    if (signFlipped) {
      playSfx('coconut-bonk');
      coach.reportMistake('zero_error_sign_flipped');
      setZeroFeedback({
        tone: 'bad',
        text: 'Sign flipped! Needle above zero is negative (−), below zero is positive (+).',
      });
      return;
    }
    if (diff <= 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Ammeter zero (' + formatSignedMa(trueZeroErrorMa) + ') confirmed!',
      });
      signalSetupIfReady(true, circuitVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — check where the needle rests with the plug key open and write it in mA.',
    });
  };

  const handleSelectCircuit = (optionId: CircuitOptionId) => {
    if (isDemo) return;
    setCircuitChoice(optionId);
    const correct = optionId === preset.circuitOptions.correctId;
    setCircuitVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupIfReady(zeroChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_circuit');
      setZeroFeedback({
        tone: 'bad',
        text: 'Not that one — the ammeter goes in series with the wire and the voltmeter across it.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = wire.trials[next - 1];
    if (target) setRheostatOhms(clampRheostatOhms(target.rheostatOhms, trueR));
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = wire.trials[next - 1];
    if (target) setRheostatOhms(clampRheostatOhms(target.rheostatOhms, trueR));
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const currentRaw = currentInput.trim();
    const voltageRaw = voltageInput.trim();
    const resistanceRaw = resistanceInput.trim();
    const parsedI = parseCurrentA(currentRaw);
    const parsedV = parseVoltageV(voltageRaw);

    if (
      currentRaw === '' ||
      voltageRaw === '' ||
      resistanceRaw === '' ||
      parsedI === null ||
      parsedV === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter the current, potential difference and R = V / I with their units before logging.',
      });
      return;
    }

    const truthI = liveTruthCurrentA;
    const truthV = liveTruthVoltageV;
    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;

    const record = buildCircuitRecord(labId, trial, {
      current: currentRaw,
      voltage: voltageRaw,
      resistance: resistanceRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedCircuitRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        currentRaw,
        voltageRaw,
        resistanceRaw,
        truthCurrentA: truthI,
        truthVoltageV: truthV,
      },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((entry) => entry.trialSlot)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({
        tone: 'ok',
        text: 'Trial ' + trialSlot + ' logged.',
      });
      setCurrentInput('');
      setVoltageInput('');
      setResistanceInput('');
      advanceTrial();
      return;
    }

    // Guided Practice feedback against the live meters.
    const parsedR = parseReadingInUnit(resistanceRaw, 'Ω');
    const expectedR = parsedI > 0 ? parsedV / parsedI : NaN;
    const iOk = Math.abs(parsedI - truthI) <= AMMETER_LC_MA / 1000 + 1e-9;
    const vOk = Math.abs(parsedV - truthV) <= VOLTMETER_LC_V + 1e-9;
    const rOk =
      parsedR !== null &&
      Number.isFinite(expectedR) &&
      Math.abs(parsedR - expectedR) <= 0.05 * Math.abs(expectedR) + 1e-12;

    if (!effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the plug key is open — close it so a current flows before taking readings.',
      });
    } else if (iOk && vOk && rOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — meters match within 1 LC. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
      setCurrentInput('');
      setVoltageInput('');
      setResistanceInput('');
    } else if (iOk && vOk && !rOk) {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but R = V / I should agree with your V and I cells (check the arithmetic).',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      const ampSlip = truthI > 0 && Math.abs(parsedI - truthI * 1000) <= 0.05 * truthI * 1000;
      setReadingFeedback({
        tone: 'bad',
        text: ampSlip
          ? 'Saved row, but the ammeter dial reads milliamperes while the table takes amperes — 1 A = 1000 mA, and include the zero correction and eye level.'
          : 'Saved row, but re-check the meters at eye level and apply the ammeter zero correction.',
      });
    }
    setCurrentInput('');
    setVoltageInput('');
    setResistanceInput('');
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      currentRaw: entry.currentRaw,
      voltageRaw: entry.voltageRaw,
      resistanceRaw: entry.resistanceRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => ({
      currentA: entry.truthCurrentA,
      voltageV: entry.truthVoltageV,
    }));
    const result = gradeOhmsLawAttempt({
      wire,
      trueZeroErrorMa,
      formulaFlags: formulaChecks,
      circuitVerified,
      enteredZeroErrorMa: parseZeroErrorInput(zeroErrorInput),
      rows,
      truths,
      meanResistance: meanResistanceRaw,
      areaMm2: areaRaw,
      resistivity: composeResistivityInput(resistivityRaw, rhoUnit),
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const trialTruths = activeLoggedEntries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' I=' +
          entry.truthCurrentA.toFixed(4) +
          ' A V=' +
          entry.truthVoltageV.toFixed(3) +
          ' V',
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueResistanceOhms: wire.resistanceOhms,
        trueAreaMm2: result.trueValues.areaMm2,
        trueResistivityOhmM: result.trueValues.resistivityOhmM,
        trueZeroErrorMa,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted =
    highlightTarget === 'circuit-bench-svg' || highlightTarget === 'circuit-bench-key';

  const fieldValues = useMemo(
    () => ({ current: currentInput, voltage: voltageInput, resistance: resistanceInput }),
    [currentInput, voltageInput, resistanceInput],
  );

  const handleFieldChange = (key: string, next: string) => {
    if (key === 'current') setCurrentInput(next);
    else if (key === 'voltage') setVoltageInput(next);
    else if (key === 'resistance') setResistanceInput(next);
  };

  const handleResultChange = (key: string, next: string) => {
    if (key === 'meanResistance') setMeanResistanceRaw(next);
    else if (key === 'areaMm2') setAreaRaw(next);
    else if (key === 'resistivity') setResistivityRaw(next);
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      ohmsLaw: next.ohmsLaw === true,
      slopeRule: next.slopeRule === true,
      resistivityFormulas: next.resistivityFormulas === true,
      meanRule: next.meanRule === true,
    });
  };

  return (
    <div className="flex flex-col gap-4" data-circuit-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG circuit + tactile rheostat controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div
          className={
            'rounded-btn ' +
            (svgHighlighted ? 'outline outline-[3px] outline-offset-2 outline-[#FFA559]' : '')
          }
        >
          <CircuitBenchSvg
            keyClosed={effectiveKeyClosed}
            rheostatOhms={effectiveRheostatOhms}
            floorOhms={floorOhms}
            lengthM={wire.lengthM}
            diameterMm={wire.diameterMm}
            examMode={isExam}
            disabled={isDemo}
            onToggleKey={handleToggleKey}
            onRheostatChange={setSafeRheostat}
            onRheostatClampHit={() => {
              if (!isDemo) playSfx('tactile-clack');
            }}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Tactile mobile-first rheostat + key controls (>= 44px touch targets) */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <DragHandle
            label="Slide rheostat with arrow keys"
            orientation="horizontal"
            disabled={isDemo}
            onKeyDown={handleRheostatKeyDown}
          />
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRheostat(-5)}>
            −5 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRheostat(-1)}>
            −1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRheostat(1)}>
            +1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRheostat(5)}>
            +5 Ω
          </Button>
          <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleToggleKey}>
            {effectiveKeyClosed ? 'Open plug key' : 'Close plug key'}
          </Button>
        </div>

        {/* Smooth range slider: label + readout stacked above the track on phones */}
        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <label htmlFor="circuit-rheostat-slider" className="micro-label shrink-0">
              Rheostat
            </label>
            {!isExam ? (
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveRheostatOhms.toFixed(1)} Ω
              </span>
            ) : null}
          </div>
          <input
            id="circuit-rheostat-slider"
            type="range"
            min={floorOhms}
            max={RHEOSTAT_MAX_OHMS}
            step={0.5}
            value={effectiveRheostatOhms}
            disabled={isDemo}
            aria-label="Rheostat resistance in ohms"
            onChange={(e) => setSafeRheostat(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>
      </div>

      {/* Readable meter panel: ammeter + voltmeter + eye-level alignment */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <MeterDials
          preset={preset}
          meterValues={{
            'circuit-ammeter': effectiveKeyClosed ? displayed.displayedCurrentA * 1000 : trueZeroErrorMa,
            'circuit-voltmeter': effectiveKeyClosed ? displayed.displayedVoltageV : 0,
          }}
          examMode={isExam}
          disabled={isDemo || isExam}
          highlighted={highlightTarget === 'circuit-bench-meters'}
          parallaxDeg={appliedParallaxDeg}
          onParallaxChange={handleParallaxChange}
        />
      </div>

      {/* Shared pure-SVG V-I graph primitive */}
      <section aria-label="Voltage against current graph">
        <GraphPanel
          points={graphPoints}
          xLabel="Current I (A)"
          yLabel="Potential difference V (V)"
          title="Voltage against current"
          showBestFit={showBestFit}
          showPointLabels
          fitLabel={fitLabel}
          slopeLabel={slopeLabel}
          ariaLabel={
            showBestFit
              ? 'Voltage against current graph with best-fit line'
              : 'Voltage against current graph of your logged readings'
          }
        />
      </section>

      {/* Setup, circuit verify, formula checks, reading logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Bench zero error: ' + formatSignedMa(trueZeroErrorMa)}
        zeroChecked={zeroChecked}
        zeroErrorInput={zeroErrorInput}
        onZeroErrorInputChange={setZeroErrorInput}
        onSaveZeroError={handleSaveZeroError}
        zeroFeedback={zeroFeedback}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        optionOrder={optionOrder}
        circuitChoice={circuitChoice}
        onSelectCircuit={(optionId) => handleSelectCircuit(optionId as CircuitOptionId)}
        activeTrial={activeTrial}
        loggedSlots={loggedSlots}
        onSelectTrial={handleSelectTrial}
        fieldValues={fieldValues}
        onFieldChange={handleFieldChange}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        previewPills={previewPills}
        resultValues={{
          meanResistance: meanResistanceRaw,
          areaMm2: areaRaw,
          resistivity: resistivityRaw,
        }}
        onResultChange={handleResultChange}
        resultSelect={{
          key: 'resistivity',
          value: rhoUnit,
          options: [
            { value: 'Ω·m', label: 'Ω·m' },
            { value: 'Ω·cm', label: 'Ω·cm' },
          ],
          ariaLabel: 'Resistivity unit',
          onChange: (next) => setRhoUnit(next === 'Ω·cm' ? 'Ω·cm' : 'Ω·m'),
        }}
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
          <p className="mt-1 text-xs font-semibold text-ink-2">
            Signed zero error:{' '}
            <strong className="mono-num text-ink">{formatSignedMa(trueZeroErrorMa)}</strong>
            {' · '}
            True R ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.resistanceOhms.toFixed(2)} Ω
            </strong>
            {' · '}
            A ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.areaMm2.toFixed(4)} mm²
            </strong>
            {' · '}
            ρ ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.resistivityOhmM.toExponential(3)} Ω·m
            </strong>
          </p>
          <p className="mt-2 text-xs font-semibold text-ink-2">
            Best-fit slope from your logged points:{' '}
            <strong className="mono-num text-ink">
              {graphFit ? graphFit.slope.toFixed(2) + ' Ω' : 'not enough points'}
            </strong>
            {' · '}
            Your mean R:{' '}
            <strong className="mono-num text-ink">
              {meanResistanceRaw.trim() || '—'}
            </strong>
            {' · '}
            True R: <strong className="mono-num text-ink">{trueR.toFixed(2)} Ω</strong>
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
                      : 'check I / V / R'}
                  {entry && !verdict.reused
                    ? ' · truth I = ' + entry.truthCurrentA.toFixed(4) + ' A, V = ' + entry.truthVoltageV.toFixed(3) + ' V'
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

/* ========================================================================== */
/* GALVANOMETER — half-deflection method + ammeter conversion                 */
/* ========================================================================== */

function GalvanometerBench({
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
}: ApparatusContract & { preset: CircuitPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateGalvSpec(seed, mode), [seed, mode]);
  const trueZeroErrorDiv = useMemo(
    () => computeZeroErrorDiv(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickGalvanometerViva(seed), [seed]);
  const optionOrder = useMemo(() => galvOptionOrder(seed), [seed]);
  const rBoxMin = useMemo(
    () => Math.min(GALV_RBOX_MIN_OHMS, spec.trials[0]?.rBoxOhms ?? GALV_RBOX_MIN_OHMS),
    [spec],
  );
  const demoFrames = preset.demoFrames as readonly GalvanometerDemoFrame[];

  const [keyClosed, setKeyClosed] = useState(false);
  const [shuntConnected, setShuntConnected] = useState(false);
  const [rBoxOhms, setRBoxOhms] = useState<number>(() => spec.trials[0]?.rBoxOhms ?? 900);
  const [shuntOhms, setShuntOhms] = useState<number>(GALV_SHUNT_MIN_OHMS);
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroErrorInput, setZeroErrorInput] = useState('');
  const [zeroFeedback, setZeroFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<GalvanometerFormulaChecks>(EMPTY_GALV_FORMULAS);
  const [circuitChoice, setCircuitChoice] = useState<string | null>(null);
  const [circuitVerified, setCircuitVerified] = useState(false);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedGalvRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<GalvanometerGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: bench state derives from demoStepIndex during render.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];
  const effectiveKeyClosed = isDemo ? demoFrame.keyClosed : keyClosed;
  const effectiveShuntConnected = isDemo ? demoFrame.shuntConnected : shuntConnected;
  const effectiveRBoxOhms = isDemo ? clampRBoxOhms(demoFrame.rBoxOhms, rBoxMin) : rBoxOhms;
  const effectiveShuntOhms = isDemo ? clampShuntOhms(demoFrame.shuntOhms) : shuntOhms;

  // Live needle deflection (mall galvanometer branch current -> divisions).
  const liveBranchMa = effectiveShuntConnected
    ? galvanometerShuntCurrentMa(effectiveRBoxOhms, spec.gOhms, effectiveShuntOhms, spec.emfV)
    : galvanometerCurrentMa(effectiveRBoxOhms, spec.gOhms, spec.emfV);
  const undeflectedDiv = effectiveKeyClosed ? needleDeflectionDiv(liveBranchMa) : 0;
  const displayedDeflectionDiv = Math.max(0, undeflectedDiv + trueZeroErrorDiv);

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

  const previewPills = useMemo(() => {
    const r = parseReadingInUnit(logValues.resistance ?? '', 'Ω');
    const s = parseReadingInUnit(logValues.shunt ?? '', 'Ω');
    const theta = parseDeflectionInput(logValues.deflection ?? '');
    const g = parseReadingInUnit(logValues.resistance_g ?? '', 'Ω');
    const pills: string[] = [];
    if (r !== null) pills.push('R = ' + Number(r.toPrecision(6)) + ' Ω');
    if (s !== null) pills.push('S = ' + Number(s.toPrecision(6)) + ' Ω');
    if (theta !== null) pills.push('θ = ' + Number(theta.toPrecision(6)) + ' div');
    if (g !== null) pills.push('G = ' + Number(g.toPrecision(6)) + ' Ω');
    if (r !== null && s !== null && r > s && s > 0) {
      const computed = (r * s) / (r - s);
      pills.push('R·S/(R−S) = ' + Number(computed.toPrecision(4)) + ' Ω');
    }
    return pills;
  }, [logValues]);

  const setSafeRBox = useCallback(
    (requestedOhms: number) => {
      if (isDemo) return;
      setRBoxOhms(clampRBoxOhms(requestedOhms, rBoxMin));
    },
    [isDemo, rBoxMin],
  );

  const nudgeRBox = (deltaOhms: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setRBoxOhms((current) => clampRBoxOhms(current + deltaOhms, rBoxMin));
  };

  const setSafeShunt = (requestedOhms: number) => {
    if (isDemo) return;
    setShuntOhms(clampShuntOhms(requestedOhms));
  };

  const handleToggleKey = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setKeyClosed((value) => !value);
  };

  const handleToggleShunt = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setShuntConnected((value) => !value);
  };

  const signalSetupIfReady = (nextZeroChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextZeroChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleSaveZeroError = () => {
    if (isDemo) return;
    const entered = parseDeflectionInput(zeroErrorInput);
    if (isExam) {
      setZeroChecked(true);
      playSfx('tactile-clack');
      setZeroFeedback({ tone: 'ok', text: 'Zero saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setZeroFeedback({
        tone: 'bad',
        text: 'Type the resting zero in divisions, like 0 or +1 div.',
      });
      return;
    }
    if (effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading', 'Open plug key K1 first — the zero is noted with no current.');
      setZeroFeedback({
        tone: 'bad',
        text: 'Open plug key K1 first — the galvanometer zero is noted with no current flowing.',
      });
      return;
    }
    if (Math.abs(entered - trueZeroErrorDiv) <= GALV_LC_DIV + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Galvanometer resting zero (' + formatZeroDiv(trueZeroErrorDiv) + ') confirmed!',
      });
      signalSetupIfReady(true, circuitVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check the resting needle position with plug key K1 open.');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — check where the needle rests with plug key K1 open and write it in divisions.',
    });
  };

  const handleSelectCircuit = (optionId: string) => {
    if (isDemo) return;
    setCircuitChoice(optionId);
    const correct = optionId === preset.circuitOptions.correctId;
    setCircuitVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupIfReady(zeroChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_circuit');
      setZeroFeedback({
        tone: 'bad',
        text: 'Not that one — R goes in series with the galvanometer and the shunt S across it.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.trials[next - 1];
    if (target) {
      setRBoxOhms(target.rBoxOhms);
      setShuntConnected(false);
    }
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = spec.trials[next - 1];
    if (target) {
      setRBoxOhms(target.rBoxOhms);
      setShuntConnected(false);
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
      seriesCurrent: next.seriesCurrent === true,
      halfRelation: next.halfRelation === true,
      halfCondition: next.halfCondition === true,
      figureOfMerit: next.figureOfMerit === true,
      ammeterShunt: next.ammeterShunt === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const resistanceRaw = (logValues.resistance ?? '').trim();
    const shuntRaw = (logValues.shunt ?? '').trim();
    const deflectionRaw = (logValues.deflection ?? '').trim();
    const gRaw = (logValues.resistance_g ?? '').trim();

    const parsedR = parseReadingInUnit(resistanceRaw, 'Ω');
    const parsedS = parseReadingInUnit(shuntRaw, 'Ω');
    const parsedDefl = parseDeflectionInput(deflectionRaw);
    const parsedG = parseReadingInUnit(gRaw, 'Ω');

    if (
      resistanceRaw === '' ||
      shuntRaw === '' ||
      deflectionRaw === '' ||
      gRaw === '' ||
      parsedR === null ||
      parsedS === null ||
      parsedDefl === null ||
      parsedG === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter R, S, the half deflection θ and G with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: GalvanometerRowTruth = {
      rBoxOhms: effectiveRBoxOhms,
      engagedShuntOhms: effectiveShuntConnected ? effectiveShuntOhms : 0,
      displayedDeflectionDiv,
    };

    const record = buildCircuitRecord(labId, trial, {
      resistance: resistanceRaw,
      shunt: shuntRaw,
      deflection: deflectionRaw,
      resistance_g: gRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedGalvRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        resistanceRaw,
        shuntRaw,
        deflectionRaw,
        gRaw,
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

    // Guided Practice feedback against the live dials.
    const halfExact = halfDeflectionExactDiv(effectiveRBoxOhms, spec.gOhms, spec.emfV);
    const rOk = Math.abs(parsedR - effectiveRBoxOhms) <= 1 + 1e-9;
    const sOk = effectiveShuntConnected && Math.abs(parsedS - effectiveShuntOhms) <= 0.1 + 1e-9;
    const deflOk = Math.abs(parsedDefl - displayedDeflectionDiv) <= GALV_LC_DIV + 1e-9;
    const halfOk = halfExact > 0 && Math.abs(displayedDeflectionDiv - halfExact) <= GALV_LC_DIV + 1e-9;
    const expectedG = parsedR > parsedS && parsedS > 0 ? (parsedR * parsedS) / (parsedR - parsedS) : null;
    const gOk =
      expectedG !== null && Math.abs(parsedG - expectedG) <= 0.05 * Math.abs(expectedG) + 1e-12;

    if (!effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but plug key K1 is open — close it so the galvanometer deflects before taking readings.',
      });
    } else if (!effectiveShuntConnected) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but shunt key K2 is open — close K2 and adjust S until the needle falls to half.',
      });
    } else if (rOk && sOk && deflOk && halfOk && gOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — needle at half and G consistent. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
      setLogValues({});
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but R should match the resistance box reading (±1 Ω).';
      if (!halfOk) {
        text = 'Saved row, but the needle is not at half deflection — adjust S until θ falls to θ0/2 (±1 div).';
      } else if (!sOk) {
        text = 'Saved row, but S should match the engaged shunt dial to 0.1 Ω.';
      } else if (!deflOk) {
        text = 'Saved row, but read the half-deflection value on the dial (±1 div).';
      } else if (!gOk) {
        text = 'Saved row, but G = R·S/(R−S) should agree with your R and S cells (check the arithmetic).';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: GalvanometerAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      resistanceRaw: entry.resistanceRaw,
      shuntRaw: entry.shuntRaw,
      deflectionRaw: entry.deflectionRaw,
      gRaw: entry.gRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeGalvanometerAttempt({
      spec,
      trueZeroErrorDiv,
      formulaFlags: formulaChecks,
      circuitVerified,
      enteredZeroErrorDiv: parseDeflectionInput(zeroErrorInput),
      rows,
      truths,
      meanG: resultValues.meanG ?? '',
      figureOfMerit: resultValues.figureOfMerit ?? '',
      ammeterShunt: resultValues.ammeterShunt ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const trialTruths = activeLoggedEntries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' R=' +
          entry.truth.rBoxOhms +
          ' Ω S=' +
          entry.truth.engagedShuntOhms.toFixed(1) +
          ' Ω θ=' +
          entry.truth.displayedDeflectionDiv.toFixed(2) +
          ' div',
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueGOhms: spec.gOhms,
        trueFigureOfMeritMaPerDiv: result.trueValues.figureOfMeritMaPerDiv,
        trueAmmeterShuntOhms: result.trueValues.ammeterShuntOhms,
        targetRangeA: spec.targetRangeA,
        trueZeroErrorDiv,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted =
    highlightTarget === 'circuit-bench-svg' || highlightTarget === 'circuit-bench-key';
  const resultBadge = 'Ammeter range ' + spec.targetRangeA + ' A';

  return (
    <div className="flex flex-col gap-4" data-circuit-bench-apparatus="true">
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG half-deflection circuit + tactile R/shunt/key controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}>
          <CircuitBenchSvg
            benchVariant="galvanometer"
            keyClosed={effectiveKeyClosed}
            galv={{
              shuntConnected: effectiveShuntConnected,
              rBoxOhms: effectiveRBoxOhms,
              shuntOhms: effectiveShuntOhms,
            }}
            examMode={isExam}
            disabled={isDemo}
            onToggleKey={handleToggleKey}
            onToggleShunt={handleToggleShunt}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Tactile R box steppers + key K1/K2 toggles (>= 44px touch targets) */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <div
            id="circuit-rbox-stepper"
            role="group"
            aria-label="Resistance box stepper"
            className="flex flex-wrap items-center gap-1.5"
          >
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-100)}>
              −100 Ω
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-10)}>
              −10 Ω
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(10)}>
              +10 Ω
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(100)}>
              +100 Ω
            </Button>
          </div>
          <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleToggleKey}>
            {effectiveKeyClosed ? 'Open plug key K1' : 'Close plug key K1'}
          </Button>
          <Button
            variant={effectiveShuntConnected ? 'mango' : 'secondary'}
            size="sm"
            sfx={false}
            disabled={isDemo}
            onClick={handleToggleShunt}
          >
            {effectiveShuntConnected ? 'Open shunt key K2' : 'Close shunt key K2'}
          </Button>
        </div>

        {/* Resistance box R slider */}
        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <label htmlFor="circuit-rbox-slider" className="micro-label shrink-0">
              R box
            </label>
            {!isExam ? (
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveRBoxOhms.toFixed(0)} Ω
              </span>
            ) : null}
          </div>
          <input
            id="circuit-rbox-slider"
            type="range"
            min={rBoxMin}
            max={GALV_RBOX_MAX_OHMS}
            step={1}
            value={effectiveRBoxOhms}
            disabled={isDemo}
            aria-label="Series resistance R in ohms"
            onChange={(e) => setSafeRBox(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>

        {/* Shunt box S slider (0.1 Ω steps) */}
        <div
          className={
            'mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3 ' +
            (highlightTarget === 'circuit-shunt-slider' ? 'rounded-btn ' + COACH_HIGHLIGHT : '')
          }
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <label htmlFor="circuit-shunt-slider" className="micro-label shrink-0">
              Shunt S
            </label>
            {!isExam ? (
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveShuntOhms.toFixed(1)} Ω
              </span>
            ) : null}
          </div>
          <input
            id="circuit-shunt-slider"
            type="range"
            min={GALV_SHUNT_MIN_OHMS}
            max={GALV_SHUNT_MAX_OHMS}
            step={0.1}
            value={effectiveShuntOhms}
            disabled={isDemo}
            aria-label="Shunt resistance S in ohms"
            onChange={(e) => setSafeShunt(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>
      </div>

      {/* Readable meter panel: 0-30 div galvanometer dial (no parallax control) */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <MeterDials
          preset={preset}
          meterValues={{ 'circuit-galvanometer': displayedDeflectionDiv }}
          examMode={isExam}
          disabled={isDemo}
          highlighted={highlightTarget === 'circuit-bench-meters'}
        />
      </div>

      {/* Setup, circuit verify, formula checks, reading logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Bench resting zero: ' + formatZeroDiv(trueZeroErrorDiv)}
        zeroChecked={zeroChecked}
        zeroErrorInput={zeroErrorInput}
        onZeroErrorInputChange={setZeroErrorInput}
        onSaveZeroError={handleSaveZeroError}
        zeroFeedback={zeroFeedback}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        optionOrder={optionOrder}
        circuitChoice={circuitChoice}
        onSelectCircuit={handleSelectCircuit}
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
          <p className="mt-1 text-xs font-semibold text-ink-2">
            True G ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.gOhms.toFixed(0)} Ω
            </strong>
            {' · '}
            Figure of merit k ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.figureOfMeritMaPerDiv.toFixed(3)} mA/div
            </strong>
            {' · '}
            Ammeter shunt ({submittedResult.trueValues.targetRangeA} A range) ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.ammeterShuntOhms.toFixed(3)} Ω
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
                      : 'check R / S / θ / G'}
                  {entry && !verdict.reused
                    ? ' · truth R = ' +
                      entry.truth.rBoxOhms +
                      ' Ω, S = ' +
                      entry.truth.engagedShuntOhms.toFixed(1) +
                      ' Ω, θ = ' +
                      entry.truth.displayedDeflectionDiv.toFixed(2) +
                      ' div'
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

/* ========================================================================== */
/* DIODE & ZENER — forward / reverse characteristics bench                    */
/* ========================================================================== */

function DiodeBench({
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
}: ApparatusContract & { preset: CircuitPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateDiodeSpec(seed, mode), [seed, mode]);
  const trueZeroErrorUa = useMemo(
    () => computeDiodeZeroErrorUa(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickDiodeViva(seed), [seed]);
  const optionOrder = useMemo(() => diodeOptionOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly DiodeDemoFrame[];

  const [psuV, setPsuV] = useState<number>(0);
  const [bias, setBias] = useState<'forward' | 'reverse'>('forward');
  const [component, setComponent] = useState<'diode' | 'zener'>('diode');
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroErrorInput, setZeroErrorInput] = useState('');
  const [zeroFeedback, setZeroFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<DiodeFormulaChecks>(EMPTY_DIODE_FORMULAS);
  const [circuitChoice, setCircuitChoice] = useState<string | null>(null);
  const [circuitVerified, setCircuitVerified] = useState(false);
  const [activeChip, setActiveChip] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedDiodeRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<DiodeGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];
  const effectivePsuV = isDemo
    ? Math.min(DIODE_PSU_MAX_V, Math.max(0, demoFrame.psuV))
    : psuV;
  const effectiveBias = isDemo ? demoFrame.bias : bias;
  const effectiveComponent = isDemo ? demoFrame.component : component;

  // Live operating point (forward Shockley solver / reverse saturation / Zener clamp).
  const liveOp = diodeOperatingPoint(effectivePsuV, effectiveBias, effectiveComponent, spec);
  const visibleMeterIds = effectiveBias === 'forward' ? FORWARD_METER_IDS : REVERSE_METER_IDS;
  const meterValues: Record<string, number> =
    effectiveBias === 'forward'
      ? {
          'circuit-ammeter': liveOp.current,
          'circuit-voltmeter': liveOp.voltageV,
        }
      : {
          'circuit-reverse-voltmeter': liveOp.voltageV,
          'circuit-microammeter': Math.max(0, liveOp.current + trueZeroErrorUa),
        };

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.chip)),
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

  // Forward graph: (V_f, I_f mA). Watch How plots the guided forward chips cumulatively.
  const forwardPoints = useMemo<GraphPoint[]>(() => {
    if (isDemo) {
      return LEARN_DIODE.chips
        .filter((chip) => chip.bias === 'forward')
        .slice(0, Math.max(0, Math.min(4, demoFrame.forwardPointCount)))
        .map((chip) => ({ x: chip.vfV, y: chip.ifMa }));
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const v = parseReadingInUnit(rawCell(record.values.vf), 'V');
      const i = parseReadingInUnit(rawCell(record.values.if_ma), 'mA');
      if (v !== null && i !== null) points.push({ x: v, y: i });
    }
    return points;
  }, [isDemo, demoFrame.forwardPointCount, sessionReadings]);

  // Reverse graph: third-quadrant convention (x = -V_r, y = -I_r in mA).
  const reversePoints = useMemo<GraphPoint[]>(() => {
    if (isDemo) {
      return LEARN_DIODE.chips
        .filter((chip) => chip.bias === 'reverse')
        .slice(0, Math.max(0, Math.min(2, demoFrame.reversePointCount)))
        .map((chip) => ({ x: -chip.vrV, y: -(chip.irUa / 1000) }));
    }
    const points: GraphPoint[] = [];
    for (const record of sessionReadings) {
      const v = parseReadingInUnit(rawCell(record.values.vr), 'V');
      const i = parseReadingInUnit(rawCell(record.values.ir), 'µA');
      if (v !== null && i !== null) points.push({ x: -v, y: -(i / 1000) });
    }
    return points;
  }, [isDemo, demoFrame.reversePointCount, sessionReadings]);

  const previewPills = useMemo(() => {
    const vf = parseReadingInUnit(logValues.vf ?? '', 'V');
    const ifMa = parseReadingInUnit(logValues.if_ma ?? '', 'mA');
    const vr = parseReadingInUnit(logValues.vr ?? '', 'V');
    const ir = parseReadingInUnit(logValues.ir ?? '', 'µA');
    const pills: string[] = [];
    if (vf !== null) pills.push('V_f = ' + Number(vf.toPrecision(6)) + ' V');
    if (ifMa !== null) pills.push('I_f = ' + Number(ifMa.toPrecision(6)) + ' mA');
    if (vr !== null) pills.push('V_r = ' + Number(vr.toPrecision(6)) + ' V');
    if (ir !== null) pills.push('I_r = ' + Number(ir.toPrecision(6)) + ' µA');
    return pills;
  }, [logValues]);

  const setSafePsu = useCallback(
    (requested: number) => {
      if (isDemo) return;
      const safe = Number.isFinite(requested) ? Math.round(requested * 100) / 100 : 0;
      setPsuV(Math.min(DIODE_PSU_MAX_V, Math.max(0, safe)));
    },
    [isDemo],
  );

  const signalSetupComplete = () => {
    if (isExam || isDemo) return;
    if (setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleSelectBias = (nextBias: 'forward' | 'reverse') => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setBias(nextBias);
  };

  const handleSelectComponent = (nextComponent: 'diode' | 'zener') => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setComponent(nextComponent);
  };

  const handleSaveZeroError = () => {
    if (isDemo) return;
    const entered = parseReadingInUnit(zeroErrorInput, 'µA');
    if (isExam) {
      setZeroChecked(true);
      playSfx('tactile-clack');
      setZeroFeedback({ tone: 'ok', text: 'Zero saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setZeroFeedback({
        tone: 'bad',
        text: 'Type the microammeter zero in µA, like 0 or +1 µA.',
      });
      return;
    }
    if (Math.abs(entered - trueZeroErrorUa) <= 2 + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Microammeter zero (' + Math.round(trueZeroErrorUa) + ' µA) confirmed!',
      });
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check the microammeter resting zero in µA.');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — check where the microammeter needle rests and write it in µA.',
    });
  };

  const handleSelectCircuit = (optionId: string) => {
    if (isDemo) return;
    setCircuitChoice(optionId);
    const correct = optionId === preset.circuitOptions.correctId;
    setCircuitVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupComplete();
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_circuit');
      setZeroFeedback({
        tone: 'bad',
        text: 'Not that one — the mA meter goes in series with the diode and the voltmeter across it.',
      });
    }
  };

  const handleSelectTrial = (chip: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(chip)));
    setActiveChip(next);
    const target = spec.chips[next - 1];
    if (target) setPsuV(target.psuV);
    setReadingFeedback(null);
  };

  const advanceChip = () => {
    if (activeChip >= TRIAL_COUNT) return;
    const next = activeChip + 1;
    setActiveChip(next);
    const target = spec.chips[next - 1];
    if (target) setPsuV(target.psuV);
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      forwardEq: next.forwardEq === true,
      kneeDefinition: next.kneeDefinition === true,
      reverseSaturation: next.reverseSaturation === true,
      zenerRegulation: next.zenerRegulation === true,
      seriesResistance: next.seriesResistance === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const vfRaw = (logValues.vf ?? '').trim();
    const ifRaw = (logValues.if_ma ?? '').trim();
    const vrRaw = (logValues.vr ?? '').trim();
    const irRaw = (logValues.ir ?? '').trim();

    const activeV = effectiveBias === 'forward' ? vfRaw : vrRaw;
    const activeI = effectiveBias === 'forward' ? ifRaw : irRaw;
    const parsedV = parseReadingInUnit(activeV, 'V');
    const parsedI = parseReadingInUnit(activeI, effectiveBias === 'forward' ? 'mA' : 'µA');

    if (activeV === '' || activeI === '' || parsedV === null || parsedI === null) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text:
          effectiveBias === 'forward'
            ? 'Enter the forward voltage and current with their units before logging.'
            : 'Enter the reverse voltage and current with their units before logging.',
      });
      return;
    }

    const chipSlot = activeChip;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: DiodeRowTruth = {
      bias: liveOp.bias,
      component: liveOp.component,
      voltageV: liveOp.voltageV,
      current: liveOp.current,
      currentUnit: liveOp.currentUnit,
    };
    const values =
      effectiveBias === 'forward'
        ? { vf: vfRaw, if_ma: ifRaw, vr: '', ir: '' }
        : { vf: '', if_ma: '', vr: vrRaw, ir: irRaw };

    const record = buildCircuitRecord(labId, trial, values);
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedDiodeRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        chip: chipSlot,
        vfRaw: values.vf,
        ifRaw: values.if_ma,
        vrRaw: values.vr,
        irRaw: values.ir,
        truth,
      },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((entry) => entry.chip)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({ tone: 'ok', text: 'Chip ' + chipSlot + ' logged.' });
      setLogValues({});
      advanceChip();
      return;
    }

    // Guided Practice feedback against the active meters.
    const vTol = effectiveBias === 'forward' ? 0.05 : 0.5;
    const iTol =
      effectiveBias === 'forward'
        ? 2
        : effectiveComponent === 'zener'
          ? 2000
          : 2;
    const vOk = Math.abs(parsedV - liveOp.voltageV) <= vTol + 1e-9;
    const iOk = Math.abs(parsedI - liveOp.current) <= iTol + 1e-9;

    if (vOk && iOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged chip ' +
          chipSlot +
          ' — V and I match the active meters within 1 LC. ' +
          uniqueCount +
          ' of 6 trial chips done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text:
          'Saved row, but V and I should match the ' +
          (effectiveBias === 'forward'
            ? 'milliammeter and voltmeter within 1 LC (V ±0.05 V, I ±2 mA).'
            : effectiveComponent === 'zener'
              ? 'microammeter and reverse voltmeter within 1 LC (V ±0.5 V, I ±2 mA on the 0–100 mA scale).'
              : 'microammeter and reverse voltmeter within 1 LC (V ±0.5 V, I ±2 µA).'),
      });
    }
    setLogValues({});
    advanceChip();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: DiodeAttemptRow[] = activeLoggedEntries.map((entry) => ({
      chip: entry.chip,
      bias: entry.truth.bias,
      component: entry.truth.component,
      vfRaw: entry.vfRaw,
      ifRaw: entry.ifRaw,
      vrRaw: entry.vrRaw,
      irRaw: entry.irRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeDiodeAttempt({
      spec,
      trueZeroErrorUa,
      formulaFlags: formulaChecks,
      circuitVerified,
      enteredZeroErrorUa: parseReadingInUnit(zeroErrorInput, 'µA'),
      rows,
      truths,
      kneeV: resultValues.kneeV ?? '',
      satUa: resultValues.satUa ?? '',
      vzV: resultValues.vzV ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const trialTruths = activeLoggedEntries
      .map((entry) =>
        entry.truth.bias === 'forward'
          ? 'C' +
            entry.chip +
            ' F V=' +
            entry.truth.voltageV.toFixed(3) +
            ' V I=' +
            entry.truth.current.toFixed(3) +
            ' mA'
          : 'C' +
            entry.chip +
            ' R V=' +
            entry.truth.voltageV.toFixed(2) +
            ' V I=' +
            entry.truth.current.toFixed(1) +
            ' µA',
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueKneeV: spec.kneeV,
        trueSatUa: spec.satUa,
        trueVzV: spec.vzV,
        trueZeroErrorUa,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'circuit-bench-svg';
  const biasHighlighted = highlightTarget === 'circuit-bias-switch';
  const componentHighlighted = highlightTarget === 'circuit-component-switch';

  return (
    <div className="flex flex-col gap-4" data-circuit-bench-apparatus="true">
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG diode/zener circuit + PSU/bias/component controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}>
          <CircuitBenchSvg
            benchVariant="diode"
            diode={{ bias: effectiveBias, component: effectiveComponent, psuV: effectivePsuV }}
            examMode={isExam}
            disabled={isDemo}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Bias + component switches and the PSU slider (>= 44px touch targets) */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <div
            id="circuit-bias-switch"
            role="group"
            aria-label="Bias switch"
            className={
              'flex flex-wrap items-center gap-1.5 rounded-btn ' +
              (biasHighlighted ? COACH_HIGHLIGHT : '')
            }
          >
            <Button
              variant={effectiveBias === 'forward' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveBias === 'forward'}
              onClick={() => handleSelectBias('forward')}
            >
              Forward bias
            </Button>
            <Button
              variant={effectiveBias === 'reverse' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveBias === 'reverse'}
              onClick={() => handleSelectBias('reverse')}
            >
              Reverse bias
            </Button>
          </div>
          <div
            id="circuit-component-switch"
            role="group"
            aria-label="Component switch"
            className={
              'flex flex-wrap items-center gap-1.5 rounded-btn ' +
              (componentHighlighted ? COACH_HIGHLIGHT : '')
            }
          >
            <Button
              variant={effectiveComponent === 'diode' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveComponent === 'diode'}
              onClick={() => handleSelectComponent('diode')}
            >
              Diode
            </Button>
            <Button
              variant={effectiveComponent === 'zener' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveComponent === 'zener'}
              onClick={() => handleSelectComponent('zener')}
            >
              Zener
            </Button>
          </div>
        </div>

        {/* PSU voltage slider (0-12 V, 0.05 V steps) */}
        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <label htmlFor="circuit-psu-slider" className="micro-label shrink-0">
              Supply voltage
            </label>
            {!isExam ? (
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectivePsuV.toFixed(2)} V
              </span>
            ) : null}
          </div>
          <input
            id="circuit-psu-slider"
            type="range"
            min={0}
            max={DIODE_PSU_MAX_V}
            step={0.05}
            value={effectivePsuV}
            disabled={isDemo}
            aria-label="Power supply voltage in volts"
            onChange={(e) => setSafePsu(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>
      </div>

      {/* Readable meter panel: forward pair (0-3 V / 0-100 mA) OR reverse pair (0-15 V / 0-50 µA) */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <MeterDials
          preset={preset}
          meterValues={meterValues}
          visibleMeterIds={visibleMeterIds}
          examMode={isExam}
          disabled={isDemo}
          highlighted={highlightTarget === 'circuit-bench-meters'}
        />
      </div>

      {/* Two stacked pure-SVG characteristic graphs (forward + third-quadrant reverse) */}
      <section id="diode-forward-graph" aria-label="Forward characteristics graph">
        <GraphPanel
          points={forwardPoints}
          xLabel="Forward voltage V_f (V)"
          yLabel="Forward current I_f (mA)"
          title="Forward characteristics"
          showBestFit={false}
          showPointLabels
          ariaLabel="Forward characteristics graph of your logged readings"
        />
      </section>
      <section id="diode-reverse-graph" aria-label="Reverse characteristics graph">
        <GraphPanel
          points={reversePoints}
          xLabel="Reverse voltage V_r (V)"
          yLabel="Reverse current I_r (mA)"
          title="Reverse characteristics"
          showBestFit={false}
          showPointLabels
          ariaLabel="Reverse characteristics graph of your logged readings"
        />
      </section>

      {/* Setup, circuit verify, formula checks, reading logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Bench resting zero: ' + Math.round(trueZeroErrorUa) + ' µA'}
        zeroChecked={zeroChecked}
        zeroErrorInput={zeroErrorInput}
        onZeroErrorInputChange={setZeroErrorInput}
        onSaveZeroError={handleSaveZeroError}
        zeroFeedback={zeroFeedback}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        optionOrder={optionOrder}
        circuitChoice={circuitChoice}
        onSelectCircuit={handleSelectCircuit}
        activeTrial={activeChip}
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
          <p className="mt-1 text-xs font-semibold text-ink-2">
            True knee voltage ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.kneeV.toFixed(2)} V
            </strong>
            {' · '}
            Saturation current ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.satUa.toFixed(0)} µA
            </strong>
            {' · '}
            Zener breakdown V_Z ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.vzV.toFixed(1)} V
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
                  Chip {verdict.chip}:{' '}
                  {verdict.ok ? 'OK' : verdict.reused ? 'chip reused' : 'check V / I'}
                  {entry && !verdict.reused
                    ? ' · ' +
                      (entry.truth.bias === 'forward' ? 'forward' : entry.truth.component) +
                      ' truth V = ' +
                      entry.truth.voltageV.toFixed(3) +
                      ' V, I = ' +
                      entry.truth.current.toFixed(2) +
                      (entry.truth.currentUnit === 'mA' ? ' mA' : ' µA')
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

/**
 * Keyed dispatcher: picks the preset bench for the lab (ohms-law default, galvanometer, diode)
 * and remounts atomically when mode, seed, or resetSignal changes.
 */
function CircuitBenchInner(props: ApparatusContract) {
  const preset = getCircuitPreset(props.labId);
  if (preset.benchVariant === 'galvanometer') {
    return <GalvanometerBench {...props} preset={preset} />;
  }
  if (preset.benchVariant === 'diode') {
    return <DiodeBench {...props} preset={preset} />;
  }
  return <OhmsLawBench {...props} preset={preset} />;
}

/** Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically. */
export default function CircuitBench(props: ApparatusContract) {
  return (
    <CircuitBenchInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
