import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CheckCircle2, CircleAlert, Eye } from 'lucide-react';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import type { GraphPoint } from '@/apparatus/shared/graphMath';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Button } from '@/components/ui/Button';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { CoachStrip } from './CoachStrip';
import { PrismBoardSvg } from './PrismBoardSvg';
import { ReadingForm, type ReadingFormFeedback } from './ReadingForm';
import type { PrismDemoFrame } from './opticalBenchCoachSteps';
import {
  buildSupplyBadges,
  getOpticalBenchPreset,
  type OpticalBenchPreset,
} from './opticalBenchPresets';
import {
  OB_EYE_MAX_DEG,
  OB_EYE_TEST_MIN_DEG,
  PRISM_D_TOL_DEG,
  PRISM_I_DIAL_MAX_DEG,
  PRISM_I_DIAL_MIN_DEG,
  PRISM_I_TOL_DEG,
  PRISM_LC_DEG,
  PRISM_PARK_MAX_DEG,
  PRISM_PARK_MIN_DEG,
  PRISM_PARK_TOL_DEG,
  TRIAL_COUNT,
  clampEyeDeg,
  clampPrismIncidenceDeg,
  clampPrismParkDeg,
  computeProtractorZeroDeg,
  generatePrismSpec,
  gradePrismAttempt,
  initialEyeOffsetDeg,
  parseDegreeInput,
  pickPrismViva,
  prArrangementOrder,
  prismSightingGapDeg,
  prismTrace,
  type OpticalBenchVivaPrompt,
  type PrismAttemptRow,
  type PrismGradeResult,
  type PrismRowTruth,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

const PRISM_ARRANGEMENT_WRONG_TEXT =
  'Not that one — pins P₁ and P₂ stand on the incident ray before face AB, and P₃ and P₄ are fixed in line looking through the prism from beyond face AC, with the normal at Q perpendicular to AB.';

interface TrackedPrismRow {
  recordId: string;
  trialSlot: number;
  values: Record<string, string>;
  truth: PrismRowTruth;
}

function rawCell(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/** Event-time stamp for a logged observation row (called only from the log handler). */
function logTimestamp(): number {
  return new Date().getTime();
}

function formatSignedDeg(value: number): string {
  if (!Number.isFinite(value)) return '0°';
  const rounded = Math.round(value);
  if (rounded === 0) return '0°';
  return (rounded > 0 ? '+' : '−') + Math.abs(rounded) + '°';
}

/** Side-view sighting inset: only the RELATIVE drift between the parked pins and the ray. */
function SightingInset({
  eyeDeg,
  gapDeg,
  showNumber,
}: {
  eyeDeg: number;
  gapDeg: number;
  showNumber: boolean;
}) {
  const W = 280;
  const H = 148;
  const swung = Math.abs(eyeDeg) >= OB_EYE_TEST_MIN_DEG;
  const shiftPx = Math.max(-58, Math.min(58, gapDeg * 16));
  const rayX = 150;
  const pinX = rayX + shiftPx;
  const eyeX = 220 + Math.max(-14, Math.min(14, eyeDeg * 0.7));
  const driftVisible = swung && Math.abs(shiftPx) >= 1;
  return (
    <svg
      id="ob-prism-sight-view"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Sighting inset: the P3 P4 pin pair seen against the emergent ray from your eye level"
      data-ob-prism-sight-view="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <rect x={11} y={13} width={W - 22} height={H - 24} rx={12} fill="#1A1412" />
      <rect
        x={6}
        y={8}
        width={W - 22}
        height={H - 24}
        rx={12}
        fill="#FFF8F0"
        stroke="#1A1412"
        strokeWidth={3.5}
      />
      {/* the ray line (dotted) the pins must sit on */}
      <line
        x1={rayX}
        y1={26}
        x2={rayX}
        y2={112}
        stroke="#9C7B52"
        strokeWidth={2}
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      {/* parked pin pair P3 P4 (offset only by the relative drift) */}
      <line
        x1={pinX}
        y1={34}
        x2={pinX}
        y2={100}
        stroke="#1A1412"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <circle cx={pinX} cy={42} r={7} fill="#FFD83B" stroke="#1A1412" strokeWidth={2.2} />
      <circle cx={pinX} cy={92} r={7} fill="#FFD83B" stroke="#1A1412" strokeWidth={2.2} />
      <text
        x={pinX + 12}
        y={46}
        fill="#1A1412"
        fontSize="11.5"
        fontWeight="700"
        style={{ fontFamily: "'Fredoka', 'Nunito', sans-serif" }}
      >
        P₃
      </text>
      <text
        x={pinX + 12}
        y={96}
        fill="#1A1412"
        fontSize="11.5"
        fontWeight="700"
        style={{ fontFamily: "'Fredoka', 'Nunito', sans-serif" }}
      >
        P₄
      </text>
      {/* relative drift arrow only while the eye is swung off-axis */}
      {driftVisible ? (
        <g data-prism-drift-arrow="true" aria-hidden="true">
          <line
            x1={Math.min(rayX, pinX)}
            y1={118}
            x2={Math.max(rayX, pinX)}
            y2={118}
            stroke="#1A1412"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <path
            d={
              pinX > rayX
                ? 'M ' + (pinX - 2) + ' 118 L ' + (pinX - 11) + ' 112 L ' + (pinX - 11) + ' 124 Z'
                : 'M ' + (pinX + 2) + ' 118 L ' + (pinX + 11) + ' 112 L ' + (pinX + 11) + ' 124 Z'
            }
            fill="#F3722C"
            stroke="#1A1412"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
        </g>
      ) : null}
      {/* sighting eye */}
      <ellipse cx={eyeX} cy={46} rx={19} ry={11} fill="#FFF8F0" stroke="#1A1412" strokeWidth={3.2} />
      <circle cx={eyeX + Math.max(-5, Math.min(5, eyeDeg * 0.3))} cy={46} r={5} fill="#1A1412" />
      <circle
        cx={eyeX + Math.max(-5, Math.min(5, eyeDeg * 0.3)) - 1.6}
        cy={44.4}
        r={1.6}
        fill="#FFF8F0"
      />
      {showNumber ? (
        <text
          x={W / 2 - 5}
          y={H - 26}
          textAnchor="middle"
          fill="#1A1412"
          fontSize="11.5"
          fontWeight="700"
          style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontVariantNumeric: 'tabular-nums' }}
        >
          relative drift {gapDeg >= 0 ? '+' : '−'}
          {Math.abs(gapDeg).toFixed(1)}°
        </text>
      ) : null}
    </svg>
  );
}

/**
 * Prism pin-board session (phy-b-08-prism): the top-down pin/protractor board branch of the
 * optical bench rig. Only the student's own dial settings, the printed protractor arcs and the
 * RELATIVE pin drift are ever rendered; the true mu stays hidden until Submit.
 */
export function PrismBoard({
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
  const activePreset = getOpticalBenchPreset(preset.labId);
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generatePrismSpec(seed, mode), [seed, mode]);
  const zeroCorrectionDeg = useMemo(
    () => computeProtractorZeroDeg(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo<OpticalBenchVivaPrompt>(() => pickPrismViva(seed), [seed]);
  const optionOrder = useMemo(() => prArrangementOrder(seed), [seed]);
  const demoFrames = activePreset.demoFrames as readonly PrismDemoFrame[];

  const [iDial, setIDial] = useState<number>(PRISM_I_DIAL_MIN_DEG);
  const [parkDeg, setParkDeg] = useState<number>(50);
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
  const [loggedEntries, setLoggedEntries] = useState<TrackedPrismRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<PrismGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: activePreset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the board state is derived from demoStepIndex
  // during render (no internal timer, no effect-setState).
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];
  const effectiveIDial = isDemo ? clampPrismIncidenceDeg(demoFrame.incidenceDeg) : iDial;
  const effectivePark = isDemo ? clampPrismParkDeg(demoFrame.parkDeg) : parkDeg;
  const effectiveEyeDeg = isDemo ? clampEyeDeg(demoFrame.eyeDeg) : eyeDeg;
  const effectiveTrial = isDemo ? Math.min(TRIAL_COUNT, Math.max(1, demoFrame.chip)) : activeTrial;

  // Live truth at the current dial (never rendered before submission).
  const liveTrace = prismTrace(effectiveIDial, spec.mu, spec.aDeg);
  const liveR1Deg = liveTrace ? liveTrace.r1Deg : null;
  const liveI2Deg = liveTrace ? liveTrace.i2Deg : 0;
  const liveDDeg = liveTrace ? liveTrace.dDeg : 0;
  const liveGapDeg = prismSightingGapDeg(effectivePark, liveI2Deg, effectiveEyeDeg);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

  // Report the Watch How frame so AutoDemoBar + CoachBar stay in sync.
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

  // Graph points: the guided chips cumulatively in Watch How, otherwise the student's own
  // logged i / d cells. Points only — no fit line on the U-curve in any mode.
  let graphPoints: GraphPoint[];
  if (isDemo) {
    const upTo = Math.max(1, Math.min(TRIAL_COUNT, effectiveTrial));
    graphPoints = spec.chips.slice(0, upTo).map((chip) => ({
      x: chip.iDeg,
      y: Math.round(chip.dDeg),
    }));
  } else {
    graphPoints = [];
    for (const record of sessionReadings) {
      const x = parseDegreeInput(rawCell(record.values.i));
      const y = parseDegreeInput(rawCell(record.values.d));
      if (x !== null && y !== null) graphPoints.push({ x, y });
    }
  }

  // Guided-only parsed previews from the student's own typed cells (echo of their own entry).
  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const i = parseDegreeInput(logValues.i ?? '');
    const d = parseDegreeInput(logValues.d ?? '');
    if (i !== null) pills.push('i = ' + Number(i.toPrecision(5)) + '°');
    if (d !== null) pills.push('d = ' + Number(d.toPrecision(5)) + '°');
    return pills;
  }, [logValues]);

  const handleIChange = (deg: number) => {
    if (isDemo) return;
    setIDial(clampPrismIncidenceDeg(deg));
  };

  const nudgeI = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setIDial((current) => clampPrismIncidenceDeg(current + delta));
  };

  const handleParkChange = (deg: number) => {
    if (isDemo) return;
    setParkDeg(clampPrismParkDeg(deg));
  };

  const nudgePark = (delta: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setParkDeg((current) => clampPrismParkDeg(current + delta));
  };

  const handleEyeChange = (deg: number) => {
    if (isDemo) return;
    setEyeDeg(clampEyeDeg(deg));
  };

  const handleEyeKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDemo) return;
    const step = event.shiftKey ? 5 : 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = effectiveEyeDeg + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = effectiveEyeDeg - step;
    else if (event.key === 'Home') next = 0;
    if (next === null) return;
    event.preventDefault();
    const clamped = clampEyeDeg(next);
    if (clamped !== effectiveEyeDeg) {
      playSfx('tactile-clack');
      setEyeDeg(clamped);
    }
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
    const entered = parseDegreeInput(indexInput);
    if (isExam) {
      // Exam Test: save silently for grading, never leak the board value.
      setIndexChecked(true);
      playSfx('tactile-clack');
      setIndexFeedback({ tone: 'ok', text: 'Zero correction saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setIndexFeedback({
        tone: 'bad',
        text: 'Type the protractor zero correction in degrees, like 0°.',
      });
      return;
    }
    if (Math.abs(entered - zeroCorrectionDeg) <= PRISM_LC_DEG + 1e-9) {
      setIndexChecked(true);
      playSfx('ding-sparkle');
      setIndexFeedback({
        tone: 'ok',
        text: 'Protractor zero correction (' + formatSignedDeg(zeroCorrectionDeg) + ') confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check the protractor zero — the clean board reads 0°.');
    setIndexFeedback({
      tone: 'bad',
      text: 'Not quite — line the zero mark of the arc up with the normal; the clean board sits at 0°.',
    });
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === activePreset.arrangementOptions.correctId;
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
      setArrangementFeedback({ tone: 'bad', text: PRISM_ARRANGEMENT_WRONG_TEXT });
    }
  };

  const snapDialToChip = (trial: number) => {
    const chip = spec.chips[trial - 1];
    if (chip) setIDial(clampPrismIncidenceDeg(chip.iDeg));
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    snapDialToChip(next);
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    snapDialToChip(next);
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

  /** Guided row feedback against the live board (never called in Exam Test). */
  const guidedRowFeedback = (raw: Record<string, string>): { ok: boolean; message: string } => {
    const parkOk =
      liveI2Deg > 0 && Math.abs(effectivePark - liveI2Deg) <= PRISM_PARK_TOL_DEG + 1e-9;
    if (!parkOk) {
      return {
        ok: false,
        message:
          'Saved row, but the P₃ P₄ pins are not aligned yet — swing the eye and slide the pair until the drift vanishes at every angle.',
      };
    }
    const parsedI = parseDegreeInput(raw.i ?? '');
    if (parsedI === null || Math.abs(parsedI - effectiveIDial) > PRISM_I_TOL_DEG + 1e-9) {
      return {
        ok: false,
        message: 'Saved row, but i should be the incidence dial angle in degrees (±1°).',
      };
    }
    const parsedD = parseDegreeInput(raw.d ?? '');
    if (parsedD === null || Math.abs(parsedD - liveDDeg) > PRISM_D_TOL_DEG + 1e-9) {
      return {
        ok: false,
        message: 'Saved row, but d must be read from your own protractor arc in degrees (±0.5°).',
      };
    }
    return { ok: true, message: '' };
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const keys = activePreset.observationKeys;
    const raw: Record<string, string> = {};
    let allFilled = true;
    for (const key of keys) {
      const value = (logValues[key] ?? '').trim();
      raw[key] = value;
      if (value === '') allFilled = false;
    }
    const parsedOk =
      allFilled &&
      parseDegreeInput(raw.i ?? '') !== null &&
      parseDegreeInput(raw.d ?? '') !== null;

    if (!parsedOk) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Fill every column with a readable value in degrees before logging.',
      });
      return;
    }

    const trialSlot = effectiveTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: PrismRowTruth = {
      iDeg: effectiveIDial,
      i2Deg: liveI2Deg,
      parkDeg: effectivePark,
      dDeg: liveDDeg,
    };
    const values: ObservationRecord['values'] = {};
    for (const key of keys) values[key] = raw[key] ?? '';

    const timestamp = logTimestamp();
    const record: ObservationRecord = {
      id: createObservationId(labId + '-pr', trial, timestamp),
      labId,
      timestamp,
      values,
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedPrismRow[] = [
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
          ' — the pins are in line and d reads off your own arc. ' +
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
    const rows: PrismAttemptRow[] = entries.map((entry) => ({
      trialSlot: entry.trialSlot,
      iRaw: entry.values.i ?? '',
      dRaw: entry.values.d ?? '',
    }));
    const formula = formulaChecks;
    const enteredIndex = parseDegreeInput(indexInput);
    const vivaCorrect =
      vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex;
    const trialTruths = entries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' i=' +
          entry.truth.iDeg.toFixed(0) +
          '° i2=' +
          entry.truth.i2Deg.toFixed(2) +
          '° park=' +
          entry.truth.parkDeg.toFixed(0) +
          '° d=' +
          entry.truth.dDeg.toFixed(2) +
          '°',
      )
      .join('; ');
    const result = gradePrismAttempt({
      spec,
      trueZeroCorrectionDeg: zeroCorrectionDeg,
      formulaFlags: {
        angleSum: formula.angleSum === true,
        deviationSum: formula.deviationSum === true,
        refractiveIndex: formula.refractiveIndex === true,
        minDeviationSymmetry: formula.minDeviationSymmetry === true,
        uCurvePrinciple: formula.uCurvePrinciple === true,
      },
      arrangementVerified,
      enteredZeroCorrectionDeg: enteredIndex,
      rows,
      truths: entries.map((entry) => entry.truth),
      dMin: resultValues.dMin ?? '',
      n: resultValues.n ?? '',
      vivaCorrect,
    });
    setSubmittedResult(result);
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueZeroCorrectionDeg: zeroCorrectionDeg,
        trialTruths,
        attemptId: formatAttemptId(seed),
        trueMu: spec.mu,
        trueDMinDeg: spec.dMinDeg,
        trueADeg: spec.aDeg,
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const badges = buildSupplyBadges(activePreset, { aDeg: spec.aDeg });
  const eye = clampEyeDeg(effectiveEyeDeg);
  const swung = Math.abs(eye) >= OB_EYE_TEST_MIN_DEG;
  const gapTol = PRISM_PARK_TOL_DEG * Math.sin((Math.abs(eye) * Math.PI) / 180);
  const gapVisible = swung && Math.abs(liveGapDeg) > gapTol;
  const pillText = !swung
    ? 'Swing the eye across face AC to test the pin alignment'
    : gapVisible
      ? 'Pins drift against the emergent ray — slide the P₃ P₄ pair'
      : 'Pins in line at this angle';
  const pillTone = !swung ? 'neutral' : gapVisible ? 'warn' : 'ok';

  return (
    <div className="flex flex-col gap-4" data-ob-bench-apparatus="true" data-ob-prism-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Pin board: top-down drawing board + prism + protractor arcs */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-ink-2">{activePreset.element.label}</span>
          <span
            id="ob-prism-a-badge"
            className="mono-num inline-flex items-center rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 font-display text-xs font-semibold leading-5 text-[#1A1412]"
          >
            {badges[0] ?? 'Prism angle A = 60°'}
          </span>
        </div>

        <div
          id="ob-prism-board"
          data-ob-prism-board="true"
          className={'rounded-btn ' + (highlightTarget === 'ob-prism-board' ? COACH_HIGHLIGHT : '')}
        >
          <PrismBoardSvg
            iDeg={effectiveIDial}
            parkDeg={effectivePark}
            r1Deg={liveR1Deg}
            eyeDeg={eye}
            aDeg={spec.aDeg}
            examMode={isExam}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Incidence dial + pins alignment dial */}
        <div className="mt-3 grid gap-3 border-t-2 border-line pt-3 sm:grid-cols-2">
          <div
            className={
              'flex flex-col gap-1.5 rounded-btn ' +
              (highlightTarget === 'ob-prism-i-dial' ? COACH_HIGHLIGHT : '')
            }
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ob-prism-i-dial" className="micro-label shrink-0">
                Incidence angle i
              </label>
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectiveIDial}°
              </span>
            </div>
            <input
              id="ob-prism-i-dial"
              type="range"
              min={PRISM_I_DIAL_MIN_DEG}
              max={PRISM_I_DIAL_MAX_DEG}
              step={1}
              value={effectiveIDial}
              disabled={isDemo}
              aria-label="Incidence dial angle in degrees"
              onChange={(e) => handleIChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div
              id="ob-prism-i-stepper"
              role="group"
              aria-label="Incidence angle stepper"
              className="flex flex-wrap items-center gap-1.5"
            >
              <StepButton onClick={() => nudgeI(-5)} disabled={isDemo}>
                −5°
              </StepButton>
              <StepButton onClick={() => nudgeI(-1)} disabled={isDemo}>
                −1°
              </StepButton>
              <StepButton onClick={() => nudgeI(1)} disabled={isDemo}>
                +1°
              </StepButton>
              <StepButton onClick={() => nudgeI(5)} disabled={isDemo}>
                +5°
              </StepButton>
            </div>
          </div>

          <div
            className={
              'flex flex-col gap-1.5 rounded-btn ' +
              (highlightTarget === 'ob-prism-pins-slider' ? COACH_HIGHLIGHT : '')
            }
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ob-prism-pins-slider" className="micro-label shrink-0">
                P₃ P₄ pins alignment
              </label>
              <span className="mono-num min-w-0 text-xs font-bold text-ink">
                {effectivePark}°
              </span>
            </div>
            <input
              id="ob-prism-pins-slider"
              type="range"
              min={PRISM_PARK_MIN_DEG}
              max={PRISM_PARK_MAX_DEG}
              step={1}
              value={effectivePark}
              disabled={isDemo}
              aria-label="Emergent pins alignment in degrees"
              onChange={(e) => handleParkChange(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div
              id="ob-prism-pins-stepper"
              role="group"
              aria-label="Emergent pins alignment stepper"
              className="flex flex-wrap items-center gap-1.5"
            >
              <StepButton onClick={() => nudgePark(-5)} disabled={isDemo}>
                −5°
              </StepButton>
              <StepButton onClick={() => nudgePark(-1)} disabled={isDemo}>
                −1°
              </StepButton>
              <StepButton onClick={() => nudgePark(1)} disabled={isDemo}>
                +1°
              </StepButton>
              <StepButton onClick={() => nudgePark(5)} disabled={isDemo}>
                +5°
              </StepButton>
            </div>
          </div>
        </div>
      </div>

      {/* Instrument panel: sighting inset + eye-level control + alignment pill */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div
          id="ob-bench-instruments"
          className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4"
        >
          <div className="min-w-0 sm:flex-1">
            <SightingInset eyeDeg={eye} gapDeg={liveGapDeg} showNumber={!isExam} />
          </div>

          <div className="flex min-w-0 flex-col gap-2 sm:flex-1">
            <div
              id="ob-prism-eye-level"
              className={
                'flex flex-col gap-1.5 rounded-btn border-2 border-line bg-card px-3 py-2 ' +
                (highlightTarget === 'ob-prism-eye-slider' ? COACH_HIGHLIGHT : '')
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <DragHandle
                  label="Adjust sighting eye level with arrow keys"
                  orientation="horizontal"
                  disabled={isDemo}
                  onKeyDown={handleEyeKeyDown}
                />
                <span className="micro-label shrink-0">Sighting eye level</span>
                <span className="mono-num rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412]">
                  {eye > 0 ? '+' : ''}
                  {eye}°
                </span>
              </div>
              <input
                id="ob-prism-eye-slider"
                type="range"
                min={-OB_EYE_MAX_DEG}
                max={OB_EYE_MAX_DEG}
                step={1}
                value={eye}
                disabled={isDemo}
                aria-label="Sighting eye level in degrees"
                onChange={(e) => handleEyeChange(clampEyeDeg(Number(e.target.value)))}
                className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p className="text-[11px] font-semibold leading-snug text-ink-2">
                Swing the eye sideways and watch the P₃ P₄ pair in the inset — the pins drift
                against the emergent ray whenever they sit off its direction.
              </p>
            </div>

            <p
              id="ob-prism-alignment-pill"
              role="status"
              aria-live="polite"
              className={
                'flex min-h-11 items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
                (pillTone === 'ok'
                  ? 'bg-palm text-[#1A1412]'
                  : pillTone === 'warn'
                    ? 'bg-accent-soft text-accent-text'
                    : 'bg-elevated text-ink')
              }
            >
              {pillTone === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : pillTone === 'warn' ? (
                <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{pillText}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Embedded i–d graph — points only, no fit line and no fit/slope pills in any mode */}
      <section
        id="ob-prism-graph"
        aria-label="Graph of your logged readings"
        className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4"
      >
        <GraphPanel
          points={graphPoints}
          xLabel={activePreset.graph?.xLabel ?? 'Angle of incidence i (°)'}
          yLabel={activePreset.graph?.yLabel ?? 'Angle of deviation d (°)'}
          title={activePreset.graph?.title ?? 'Angle of deviation against angle of incidence'}
          showBestFit={false}
          showPointLabels
          ariaLabel="Angle of deviation against angle of incidence graph of your logged readings"
        />
        <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
          {isExam
            ? 'Points plot straight from your logged i and d readings.'
            : 'Points only — the lowest point of your own U-shaped curve gives the minimum deviation D; use it in n = sin((A + D)/2)/sin(A/2).'}
        </p>
      </section>

      {/* Setup, arrangement verify, formula checks, logger, results, viva & submit */}
      <ReadingForm
        preset={activePreset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchIndexText={'Protractor zero correction: ' + formatSignedDeg(zeroCorrectionDeg)}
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
        resultBadge={'Prism angle A = ' + spec.aDeg.toFixed(0) + '°'}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= TRIAL_COUNT}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          id="ob-prism-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">
            {'True μ = ' +
              submittedResult.trueValues.mu.toFixed(3) +
              ' · D_m = ' +
              submittedResult.trueValues.dMinDeg.toFixed(2) +
              '° · n = ' +
              submittedResult.trueValues.mu.toFixed(3)}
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
                  {verdict.ok ? 'OK' : verdict.reused ? 'chip reused' : 'check the row'}
                  {entry && !verdict.reused
                    ? ' · truth i = ' +
                      entry.truth.iDeg.toFixed(0) +
                      '°, i₂ = ' +
                      entry.truth.i2Deg.toFixed(2) +
                      '°, pins parked at ' +
                      entry.truth.parkDeg.toFixed(0) +
                      '°, d = ' +
                      entry.truth.dDeg.toFixed(2) +
                      '°'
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

/** Compact stepper button styled identically to the needle-bench steppers. */
function StepButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <Button variant="secondary" size="sm" sfx={false} disabled={disabled} onClick={onClick} className="min-h-11">
      {children}
    </Button>
  );
}

export default PrismBoard;
