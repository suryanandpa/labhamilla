import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { snapToStep } from '@/apparatus/shared/scaleMath';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine, type CoachEngineController } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { MetreBridgeSvg } from './MetreBridgeSvg';
import { MeterDials } from './MeterDials';
import { ReadingForm } from './ReadingForm';
import type { BridgeDemoFrame, PotDemoFrame } from './metreBridgeCoachSteps';
import { getMetreBridgePreset, type MetreBridgePreset } from './metreBridgePresets';
import {
  BRIDGE_L_LC_CM,
  BRIDGE_R_LC_OHMS,
  BRIDGE_RBOX_MAX_OHMS,
  BRIDGE_RBOX_MIN_OHMS,
  GALV_LC_DIV,
  GALV_MAX_DIV,
  GALV_MIN_DIV,
  MB_JOCKEY_MAX_CM,
  MB_JOCKEY_MIN_CM,
  MB_JOCKEY_STEP_CM,
  MB_WIRE_CM,
  POT_L_LC_CM,
  POT_R_LC_OHMS,
  POT_RBOX_MAX_OHMS,
  POT_RBOX_MIN_OHMS,
  TRIAL_COUNT,
  bridgeDeflectionDiv,
  bridgeNullCm,
  bridgeOptionOrder,
  clampBridgeRBoxOhms,
  clampParallaxDeg,
  clampPotRBoxOhms,
  composeResistivityInput,
  computeZeroErrorDiv,
  generateBridgeSpec,
  generatePotSpec,
  gradeBridgeAttempt,
  gradePotAttempt,
  initialParallaxDeg,
  internalFromReadings,
  parseDivInput,
  parseReadingInUnit,
  parallaxShiftDiv,
  pickBridgeViva,
  pickPotViva,
  potDeflectionDiv,
  potNullCm,
  potOptionOrder,
  potSecondaryV,
  unknownFromReadings,
  type BridgeAttemptRow,
  type BridgeFormulaChecks,
  type BridgeGapOrder,
  type BridgeGradeResult,
  type BridgeRowTruth,
  type PotAttemptRow,
  type PotFormulaChecks,
  type PotGradeResult,
  type PotRowTruth,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

const EMPTY_BRIDGE_FORMULAS: BridgeFormulaChecks = {
  wheatstoneBalance: false,
  sFormula: false,
  resistivityFormulas: false,
  interchangeRule: false,
};

const EMPTY_POT_FORMULAS: PotFormulaChecks = {
  emfBalance: false,
  terminalV: false,
  internalR: false,
  gradient: false,
  noCurrentPrinciple: false,
};

interface TrackedBridgeRow {
  recordId: string;
  trialSlot: number;
  resistanceRaw: string;
  lengthRaw: string;
  unknownRaw: string;
  truth: BridgeRowTruth;
}

interface TrackedPotRow {
  recordId: string;
  trialSlot: number;
  resistanceRaw: string;
  l0Raw: string;
  lRaw: string;
  internalRaw: string;
  truth: PotRowTruth;
}

function buildMetreBridgeRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-mb', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

function clampJockeyCm(requested: number): number {
  if (!Number.isFinite(requested)) return 0;
  return snapToStep(requested, MB_JOCKEY_STEP_CM, MB_JOCKEY_MIN_CM, MB_JOCKEY_MAX_CM);
}

function clampNeedleDiv(div: number): number {
  if (!Number.isFinite(div)) return 0;
  return Math.min(GALV_MAX_DIV, Math.max(GALV_MIN_DIV, div));
}

function formatSignedDiv(div: number): string {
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

/** Shared jockey slider + steppers (both variants use the same mb-jockey ids). */
function JockeyControls({
  jockeyCm,
  disabled,
  highlighted,
  onJockeyChange,
}: {
  jockeyCm: number;
  disabled: boolean;
  highlighted: boolean;
  onJockeyChange: (cm: number) => void;
}) {
  const nudge = (delta: number) => {
    if (disabled) return;
    playSfx('tactile-clack');
    onJockeyChange(clampJockeyCm(jockeyCm + delta));
  };
  return (
    <>
      <div
        className={
          'mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3 ' +
          (highlighted ? 'rounded-btn ' + COACH_HIGHLIGHT : '')
        }
      >
        <div className="flex min-w-0 items-center justify-between gap-2 sm:w-32 sm:shrink-0">
          <label htmlFor="mb-jockey-slider" className="micro-label shrink-0">
            Jockey
          </label>
          <span className="mono-num min-w-0 text-xs font-bold text-ink">
            {jockeyCm.toFixed(1)} cm
          </span>
        </div>
        <input
          id="mb-jockey-slider"
          type="range"
          min={MB_JOCKEY_MIN_CM}
          max={MB_JOCKEY_MAX_CM}
          step={MB_JOCKEY_STEP_CM}
          value={jockeyCm}
          disabled={disabled}
          aria-label="Jockey position in centimetres"
          onChange={(e) => onJockeyChange(clampJockeyCm(Number(e.target.value)))}
          className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
        />
      </div>
      <div
        id="mb-jockey-stepper"
        role="group"
        aria-label="Jockey stepper"
        className="mt-2 flex flex-wrap items-center gap-1.5"
      >
        <Button variant="secondary" size="sm" sfx={false} disabled={disabled} onClick={() => nudge(-1)}>
          −1 cm
        </Button>
        <Button variant="secondary" size="sm" sfx={false} disabled={disabled} onClick={() => nudge(-0.1)}>
          −0.1 cm
        </Button>
        <Button variant="secondary" size="sm" sfx={false} disabled={disabled} onClick={() => nudge(0.1)}>
          +0.1 cm
        </Button>
        <Button variant="secondary" size="sm" sfx={false} disabled={disabled} onClick={() => nudge(1)}>
          +1 cm
        </Button>
      </div>
    </>
  );
}

/* ========================================================================== */
/* METRE BRIDGE — Wheatstone balance, interchange check & resistivity          */
/* ========================================================================== */

function BridgeBench({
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
}: ApparatusContract & { preset: MetreBridgePreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateBridgeSpec(seed, mode), [seed, mode]);
  const trueZeroErrorDiv = useMemo(
    () => computeZeroErrorDiv(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickBridgeViva(seed), [seed]);
  const optionOrder = useMemo(() => bridgeOptionOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly BridgeDemoFrame[];

  const [keyClosed, setKeyClosed] = useState(false);
  const [gapOrder, setGapOrder] = useState<BridgeGapOrder>('normal');
  const [rBoxOhms, setRBoxOhms] = useState<number>(() => spec.chips[0]?.rBoxOhms ?? 10);
  const [jockeyCm, setJockeyCm] = useState<number>(0);
  const [parallaxDeg, setParallaxDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroErrorInput, setZeroErrorInput] = useState('');
  const [zeroFeedback, setZeroFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<BridgeFormulaChecks>(EMPTY_BRIDGE_FORMULAS);
  const [circuitChoice, setCircuitChoice] = useState<string | null>(null);
  const [circuitVerified, setCircuitVerified] = useState(false);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedBridgeRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [rhoUnit, setRhoUnit] = useState<'Ω·m' | 'Ω·cm'>('Ω·m');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<BridgeGradeResult | null>(null);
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
  const effectiveGapOrder: BridgeGapOrder = isDemo ? demoFrame.gapOrder : gapOrder;
  const effectiveRBoxOhms = isDemo ? clampBridgeRBoxOhms(demoFrame.rBoxOhms) : rBoxOhms;
  const effectiveJockeyCm = isDemo ? clampJockeyCm(demoFrame.jockeyCm) : jockeyCm;

  // Live truth at the current bench setting (never shown before submission).
  const liveNullCm = bridgeNullCm(effectiveRBoxOhms, spec.sOhms, effectiveGapOrder);
  const liveDeflectionDiv = effectiveKeyClosed
    ? bridgeDeflectionDiv(effectiveJockeyCm, effectiveRBoxOhms, spec.sOhms, effectiveGapOrder)
    : 0;

  // In Exam Test without the parallax mess-up the eye stays pinned level so drags cannot
  // silently sabotage the attempt; guided practice lets students explore eye level.
  const appliedParallaxDeg = isExam && !imperfections.parallaxOffset ? 0 : parallaxDeg;
  const displayedNeedleDiv = clampNeedleDiv(
    liveDeflectionDiv + trueZeroErrorDiv + parallaxShiftDiv(appliedParallaxDeg),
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

  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  // Guided-only parsed previews from the student's own typed cells.
  const previewPills = useMemo(() => {
    const previewR = parseReadingInUnit(logValues.resistance ?? '', 'Ω');
    const previewL = parseReadingInUnit(logValues.length ?? '', 'cm');
    const previewS = parseReadingInUnit(logValues.unknown ?? '', 'Ω');
    const pills: string[] = [];
    if (previewR !== null) pills.push('R = ' + Number(previewR.toPrecision(6)) + ' Ω');
    if (previewL !== null) pills.push('l = ' + Number(previewL.toPrecision(6)) + ' cm');
    if (previewS !== null) pills.push('S = ' + Number(previewS.toPrecision(6)) + ' Ω');
    if (previewR !== null && previewL !== null) {
      const computed = unknownFromReadings(previewR, previewL, effectiveGapOrder);
      if (computed > 0) {
        pills.push(
          (effectiveGapOrder === 'interchanged' ? 'R·l/(100−l) = ' : 'R(100−l)/l = ') +
            Number(computed.toPrecision(4)) +
            ' Ω',
        );
      }
    }
    return pills;
  }, [logValues, effectiveGapOrder]);

  const setSafeRBox = (requestedOhms: number) => {
    if (isDemo) return;
    setRBoxOhms(clampBridgeRBoxOhms(requestedOhms));
  };

  const nudgeRBox = (deltaOhms: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setRBoxOhms((current) => clampBridgeRBoxOhms(current + deltaOhms));
  };

  const handleJockeyChange = (cm: number) => {
    if (isDemo) return;
    const next = clampJockeyCm(cm);
    if (next !== jockeyCm) setJockeyCm(next);
  };

  const handleToggleKey = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setKeyClosed((value) => !value);
  };

  const handleSelectGapOrder = (next: BridgeGapOrder) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setGapOrder(next);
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
    const entered = parseDivInput(zeroErrorInput);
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
        text: 'Type the resting zero in divisions, like 0 or +1 div.',
      });
      return;
    }
    if (effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading', 'Open the plug key first — the zero is noted with no current.');
      setZeroFeedback({
        tone: 'bad',
        text: 'Open the plug key first — the galvanometer zero is noted with no current flowing.',
      });
      return;
    }
    if (Math.abs(entered - trueZeroErrorDiv) <= GALV_LC_DIV + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Galvanometer resting zero (' + formatSignedDiv(trueZeroErrorDiv) + ') confirmed!',
      });
      signalSetupIfReady(true, circuitVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check where the needle rests with the plug key open.');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — check where the needle rests with the plug key open and write it in divisions.',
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
        text: 'Not that one — battery across the wire, R in the left gap, given wire in the right gap, galvanometer from jockey to middle strip.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) setRBoxOhms(clampBridgeRBoxOhms(target.rBoxOhms));
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) setRBoxOhms(clampBridgeRBoxOhms(target.rBoxOhms));
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      wheatstoneBalance: next.wheatstoneBalance === true,
      sFormula: next.sFormula === true,
      resistivityFormulas: next.resistivityFormulas === true,
      interchangeRule: next.interchangeRule === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const resistanceRaw = (logValues.resistance ?? '').trim();
    const lengthRaw = (logValues.length ?? '').trim();
    const unknownRaw = (logValues.unknown ?? '').trim();
    const parsedR = parseReadingInUnit(resistanceRaw, 'Ω');
    const parsedL = parseReadingInUnit(lengthRaw, 'cm');
    const parsedS = parseReadingInUnit(unknownRaw, 'Ω');

    if (
      resistanceRaw === '' ||
      lengthRaw === '' ||
      unknownRaw === '' ||
      parsedR === null ||
      parsedL === null ||
      parsedS === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter R, the balancing length l and the unknown S with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: BridgeRowTruth = {
      rBoxOhms: effectiveRBoxOhms,
      nullCm: liveNullCm,
      gapOrder: effectiveGapOrder,
    };

    const record = buildMetreBridgeRecord(labId, trial, {
      resistance: resistanceRaw,
      length: lengthRaw,
      unknown: unknownRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedBridgeRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        resistanceRaw,
        lengthRaw,
        unknownRaw,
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
    const chip = spec.chips[trialSlot - 1];
    const gapOk = Boolean(chip && effectiveGapOrder === chip.gapOrder);
    const rOk = Math.abs(parsedR - effectiveRBoxOhms) <= BRIDGE_R_LC_OHMS + 1e-9;
    const lOk = Math.abs(parsedL - liveNullCm) <= BRIDGE_L_LC_CM + 1e-9;
    const expectedS = unknownFromReadings(parsedR, parsedL, effectiveGapOrder);
    const sOk = expectedS > 0 && Math.abs(parsedS - expectedS) <= 0.05 * expectedS + 1e-12;

    if (!effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the plug key is open — close it so a current flows before hunting the null.',
      });
    } else if (!gapOk) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but this trial needs the gap switch flipped — chips 4–6 run interchanged (S left, R right).',
      });
    } else if (rOk && lOk && sOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — the needle settles at zero within 0.1 cm and S is consistent. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but R should match the resistance box dial (±0.1 Ω).';
      if (!rOk) {
        text = 'Saved row, but R should match the resistance box dial (±0.1 Ω).';
      } else if (!lOk) {
        text = 'Saved row, but read l at the exact null (to 0.1 cm) — the needle only settles at zero there.';
      } else if (!sOk) {
        text =
          effectiveGapOrder === 'interchanged'
            ? 'Saved row, but S = R·l/(100 − l) should agree with your own R and l cells (±5%).'
            : 'Saved row, but S = R(100 − l)/l should agree with your own R and l cells (±5%).';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: BridgeAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      resistanceRaw: entry.resistanceRaw,
      lengthRaw: entry.lengthRaw,
      unknownRaw: entry.unknownRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeBridgeAttempt({
      spec,
      trueZeroErrorDiv,
      formulaFlags: formulaChecks,
      circuitVerified,
      enteredZeroErrorDiv: parseDivInput(zeroErrorInput),
      rows,
      truths,
      meanS: resultValues.meanS ?? '',
      areaMm2: resultValues.areaMm2 ?? '',
      resistivity: composeResistivityInput(resultValues.resistivity ?? '', rhoUnit),
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const trialTruths = activeLoggedEntries
      .map(
        (entry) =>
          'T' +
          entry.trialSlot +
          ' R=' +
          entry.truth.rBoxOhms.toFixed(1) +
          ' Ω l=' +
          entry.truth.nullCm.toFixed(2) +
          ' cm ' +
          entry.truth.gapOrder,
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueSOhms: spec.sOhms,
        trueLengthM: spec.lengthM,
        trueDiameterMm: spec.diameterMm,
        trueAreaMm2: result.trueValues.areaMm2,
        trueResistivityOhmM: result.trueValues.resistivityOhmM,
        trueZeroErrorDiv,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'mb-bench-svg';
  const resultBadge =
    'L = ' + spec.lengthM.toFixed(2) + ' m · d = ' + spec.diameterMm.toFixed(2) + ' mm';

  return (
    <div className="flex flex-col gap-4" data-mb-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG wire-and-jockey bridge + tactile controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}>
          <MetreBridgeSvg
            benchVariant="bridge"
            keyClosed={effectiveKeyClosed}
            examMode={isExam}
            disabled={isDemo}
            lengthM={spec.lengthM}
            diameterMm={spec.diameterMm}
            supplyBadge={preset.supplyBadge}
            bridge={{
              gapOrder: effectiveGapOrder,
              rBoxOhms: effectiveRBoxOhms,
              jockeyCm: effectiveJockeyCm,
            }}
            onToggleKey={handleToggleKey}
            onJockeyChange={handleJockeyChange}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Gap switch + plug key toggle (>= 44px touch targets) */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <div
            id="mb-gap-switch"
            role="group"
            aria-label="Gap order"
            className={
              'flex flex-wrap items-center gap-1.5 rounded-btn ' +
              (highlightTarget === 'mb-gap-switch' ? COACH_HIGHLIGHT : '')
            }
          >
            <Button
              variant={effectiveGapOrder === 'normal' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveGapOrder === 'normal'}
              onClick={() => handleSelectGapOrder('normal')}
            >
              Normal order
            </Button>
            <Button
              variant={effectiveGapOrder === 'interchanged' ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={isDemo}
              aria-pressed={effectiveGapOrder === 'interchanged'}
              onClick={() => handleSelectGapOrder('interchanged')}
            >
              Interchanged
            </Button>
          </div>
          <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleToggleKey}>
            {effectiveKeyClosed ? 'Open plug key' : 'Close plug key'}
          </Button>
        </div>

        {/* Resistance box R steppers (0.1 ohm dial) */}
        <div
          id="mb-rbox-stepper"
          role="group"
          aria-label="Resistance box stepper"
          className="mt-3 flex flex-wrap items-center gap-1.5"
        >
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-10)}>
            −10 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-1)}>
            −1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-0.1)}>
            −0.1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(0.1)}>
            +0.1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(1)}>
            +1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(10)}>
            +10 Ω
          </Button>
        </div>

        {/* R box slider (0.1 ohm steps) */}
        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center justify-between gap-2 sm:w-32 sm:shrink-0">
            <label htmlFor="mb-rbox-slider" className="micro-label shrink-0">
              R box
            </label>
            <span className="mono-num min-w-0 text-xs font-bold text-ink">
              {effectiveRBoxOhms.toFixed(1)} Ω
            </span>
          </div>
          <input
            id="mb-rbox-slider"
            type="range"
            min={BRIDGE_RBOX_MIN_OHMS}
            max={BRIDGE_RBOX_MAX_OHMS}
            step={0.1}
            value={effectiveRBoxOhms}
            disabled={isDemo}
            aria-label="Resistance box R in ohms"
            onChange={(e) => setSafeRBox(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>

        {/* Jockey slider + steppers (0.1 cm steps across the 100 cm wire) */}
        <JockeyControls
          jockeyCm={effectiveJockeyCm}
          disabled={isDemo}
          highlighted={highlightTarget === 'mb-jockey-slider'}
          onJockeyChange={handleJockeyChange}
        />
      </div>

      {/* Readable meter panel: centre-zero galvanometer + eye-level alignment */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <MeterDials
          preset={preset}
          meterValues={{ 'mb-galvanometer': displayedNeedleDiv }}
          examMode={isExam}
          disabled={isDemo || isExam}
          highlighted={highlightTarget === 'mb-bench-meters'}
          parallaxDeg={appliedParallaxDeg}
          onParallaxChange={handleParallaxChange}
        />
      </div>

      {/* Setup, circuit verify, formula checks, reading logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Bench resting zero: ' + formatSignedDiv(trueZeroErrorDiv)}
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
            True S ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.sOhms.toFixed(2)} Ω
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
            {' · '}
            L = <strong className="mono-num text-ink">{spec.lengthM.toFixed(2)} m</strong>
            {' · '}
            d = <strong className="mono-num text-ink">{spec.diameterMm.toFixed(2)} mm</strong>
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
                      : !verdict.gapOk
                        ? 'gap order mismatch'
                        : 'check R / l / S'}
                  {entry && !verdict.reused
                    ? ' · truth R = ' +
                      entry.truth.rBoxOhms.toFixed(1) +
                      ' Ω, l = ' +
                      entry.truth.nullCm.toFixed(2) +
                      ' cm, ' +
                      entry.truth.gapOrder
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
/* POTENTIOMETER — internal resistance of a given cell                         */
/* ========================================================================== */

function PotentiometerBench({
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
}: ApparatusContract & { preset: MetreBridgePreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generatePotSpec(seed, mode), [seed, mode]);
  const trueZeroErrorDiv = useMemo(
    () => computeZeroErrorDiv(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickPotViva(seed), [seed]);
  const optionOrder = useMemo(() => potOptionOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly PotDemoFrame[];

  const [keyClosed, setKeyClosed] = useState(false);
  const [shuntClosed, setShuntClosed] = useState(false);
  const [rBoxOhms, setRBoxOhms] = useState<number>(() => spec.chips[0]?.rBoxOhms ?? 5);
  const [jockeyCm, setJockeyCm] = useState<number>(0);
  const [parallaxDeg, setParallaxDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroChecked, setZeroChecked] = useState(false);
  const [zeroErrorInput, setZeroErrorInput] = useState('');
  const [zeroFeedback, setZeroFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<PotFormulaChecks>(EMPTY_POT_FORMULAS);
  const [circuitChoice, setCircuitChoice] = useState<string | null>(null);
  const [circuitVerified, setCircuitVerified] = useState(false);
  const [activeTrial, setActiveTrial] = useState(1);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedPotRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<PotGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];
  const effectiveKeyClosed = isDemo ? demoFrame.keyClosed : keyClosed;
  const effectiveShuntClosed = isDemo ? demoFrame.shuntClosed : shuntClosed;
  const effectiveRBoxOhms = isDemo ? clampPotRBoxOhms(demoFrame.rBoxOhms) : rBoxOhms;
  const effectiveJockeyCm = isDemo ? clampJockeyCm(demoFrame.jockeyCm) : jockeyCm;

  const gradientVPerCm = spec.gradientVPerCm;
  const liveSecondaryV = potSecondaryV(
    spec.cellEmfV,
    spec.internalOhms,
    effectiveRBoxOhms,
    effectiveShuntClosed,
  );
  const liveNullCm = potNullCm(liveSecondaryV, gradientVPerCm);
  const liveDeflectionDiv = effectiveKeyClosed
    ? potDeflectionDiv(effectiveJockeyCm, liveSecondaryV, gradientVPerCm)
    : 0;

  const appliedParallaxDeg = isExam && !imperfections.parallaxOffset ? 0 : parallaxDeg;
  const displayedNeedleDiv = clampNeedleDiv(
    liveDeflectionDiv + trueZeroErrorDiv + parallaxShiftDiv(appliedParallaxDeg),
  );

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
    const previewR = parseReadingInUnit(logValues.resistance ?? '', 'Ω');
    const previewL0 = parseReadingInUnit(logValues.l0 ?? '', 'cm');
    const previewL = parseReadingInUnit(logValues.l ?? '', 'cm');
    const previewInternal = parseReadingInUnit(logValues.internal ?? '', 'Ω');
    const pills: string[] = [];
    if (previewR !== null) pills.push('R = ' + Number(previewR.toPrecision(6)) + ' Ω');
    if (previewL0 !== null) pills.push('l₀ = ' + Number(previewL0.toPrecision(6)) + ' cm');
    if (previewL !== null) pills.push('l = ' + Number(previewL.toPrecision(6)) + ' cm');
    if (previewInternal !== null) pills.push('r = ' + Number(previewInternal.toPrecision(6)) + ' Ω');
    if (previewR !== null && previewL0 !== null && previewL !== null) {
      const computed = internalFromReadings(previewR, previewL0, previewL);
      if (computed > 0) pills.push('R(l₀−l)/l = ' + Number(computed.toPrecision(4)) + ' Ω');
    }
    return pills;
  }, [logValues]);

  const setSafeRBox = (requestedOhms: number) => {
    if (isDemo) return;
    setRBoxOhms(clampPotRBoxOhms(requestedOhms));
  };

  const nudgeRBox = (deltaOhms: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setRBoxOhms((current) => clampPotRBoxOhms(current + deltaOhms));
  };

  const handleJockeyChange = (cm: number) => {
    if (isDemo) return;
    const next = clampJockeyCm(cm);
    if (next !== jockeyCm) setJockeyCm(next);
  };

  const handleToggleKey = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setKeyClosed((value) => !value);
  };

  const handleToggleShunt = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setShuntClosed((value) => !value);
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
    const entered = parseDivInput(zeroErrorInput);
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
      coach.reportMistake('wrong_reading', 'Open the driver key first — the zero is noted with no current.');
      setZeroFeedback({
        tone: 'bad',
        text: 'Open the driver key first — the galvanometer zero is noted with no current flowing.',
      });
      return;
    }
    if (Math.abs(entered - trueZeroErrorDiv) <= GALV_LC_DIV + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setZeroFeedback({
        tone: 'ok',
        text: 'Galvanometer resting zero (' + formatSignedDiv(trueZeroErrorDiv) + ') confirmed!',
      });
      signalSetupIfReady(true, circuitVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading', 'Check where the needle rests with the driver key open.');
    setZeroFeedback({
      tone: 'bad',
      text: 'Not quite — check where the needle rests with the driver key open and write it in divisions.',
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
        text: 'Not that one — the driver feeds the wire, the given cell sits in the secondary with the galvanometer, and R + key K shunt the cell.',
      });
    }
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    const next = Math.min(TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) setRBoxOhms(clampPotRBoxOhms(target.rBoxOhms));
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= TRIAL_COUNT) return;
    const next = activeTrial + 1;
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    if (target) setRBoxOhms(clampPotRBoxOhms(target.rBoxOhms));
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      emfBalance: next.emfBalance === true,
      terminalV: next.terminalV === true,
      internalR: next.internalR === true,
      gradient: next.gradient === true,
      noCurrentPrinciple: next.noCurrentPrinciple === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const resistanceRaw = (logValues.resistance ?? '').trim();
    const l0Raw = (logValues.l0 ?? '').trim();
    const lRaw = (logValues.l ?? '').trim();
    const internalRaw = (logValues.internal ?? '').trim();
    const parsedR = parseReadingInUnit(resistanceRaw, 'Ω');
    const parsedL0 = parseReadingInUnit(l0Raw, 'cm');
    const parsedL = parseReadingInUnit(lRaw, 'cm');
    const parsedInternal = parseReadingInUnit(internalRaw, 'Ω');

    if (
      resistanceRaw === '' ||
      l0Raw === '' ||
      lRaw === '' ||
      internalRaw === '' ||
      parsedR === null ||
      parsedL0 === null ||
      parsedL === null ||
      parsedInternal === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter R, l₀, l and r with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth: PotRowTruth = {
      rBoxOhms: effectiveRBoxOhms,
      l0Cm: spec.openNullCm,
      lCm: liveNullCm,
      shuntClosed: effectiveShuntClosed,
    };

    const record = buildMetreBridgeRecord(labId, trial, {
      resistance: resistanceRaw,
      l0: l0Raw,
      l: lRaw,
      internal: internalRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedPotRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        resistanceRaw,
        l0Raw,
        lRaw,
        internalRaw,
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

    const rOk = Math.abs(parsedR - effectiveRBoxOhms) <= POT_R_LC_OHMS + 1e-9;
    const l0Ok = Math.abs(parsedL0 - spec.openNullCm) <= POT_L_LC_CM + 1e-9;
    const lOk = Math.abs(parsedL - liveNullCm) <= POT_L_LC_CM + 1e-9;
    const expectedInternal = internalFromReadings(parsedR, parsedL0, parsedL);
    const internalOk =
      expectedInternal > 0 &&
      Math.abs(parsedInternal - expectedInternal) <= 0.05 * expectedInternal + 1e-12;

    if (!effectiveKeyClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the driver key is open — close it so the primary wire carries the steady gradient current.',
      });
    } else if (!effectiveShuntClosed) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but shunt key K is open — close K across the cell before logging the closed-circuit balance l.',
      });
    } else if (rOk && l0Ok && lOk && internalOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — l₀ and l match within 0.1 cm and r is consistent. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but R should match the shunt box dial (±1 Ω).';
      if (!rOk) {
        text = 'Saved row, but R should match the shunt box dial (±1 Ω).';
      } else if (!l0Ok) {
        text = 'Saved row, but l₀ should be the open-circuit balance (to 0.1 cm) with key K open.';
      } else if (!lOk) {
        text = 'Saved row, but read the closed-circuit balance l to 0.1 cm where the needle settles at zero.';
      } else if (!internalOk) {
        text = 'Saved row, but r = R(l₀ − l)/l should agree with your own R, l₀ and l cells (±5%).';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: PotAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      resistanceRaw: entry.resistanceRaw,
      l0Raw: entry.l0Raw,
      lRaw: entry.lRaw,
      internalRaw: entry.internalRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradePotAttempt({
      spec,
      trueZeroErrorDiv,
      formulaFlags: formulaChecks,
      circuitVerified,
      enteredZeroErrorDiv: parseDivInput(zeroErrorInput),
      rows,
      truths,
      meanR: resultValues.meanR ?? '',
      gradient: resultValues.gradient ?? '',
      cellEmf: resultValues.cellEmf ?? '',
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
          ' Ω l0=' +
          entry.truth.l0Cm.toFixed(1) +
          ' cm l=' +
          entry.truth.lCm.toFixed(2) +
          ' cm K=' +
          (entry.truth.shuntClosed ? 'closed' : 'open'),
      )
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueCellEmfV: spec.cellEmfV,
        trueInternalOhms: spec.internalOhms,
        trueOpenNullCm: spec.openNullCm,
        trueGradientVPerCm: result.trueValues.gradientVPerCm,
        trueZeroErrorDiv,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const svgHighlighted = highlightTarget === 'mb-bench-svg';
  const resultBadge = 'Driver 2.0 V · Wire ' + MB_WIRE_CM + ' cm';

  return (
    <div className="flex flex-col gap-4" data-mb-bench-apparatus="true">
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className={'rounded-btn ' + (svgHighlighted ? COACH_HIGHLIGHT : '')}>
          <MetreBridgeSvg
            benchVariant="potentiometer"
            keyClosed={effectiveKeyClosed}
            examMode={isExam}
            disabled={isDemo}
            supplyBadge={preset.supplyBadge}
            pot={{
              rBoxOhms: effectiveRBoxOhms,
              jockeyCm: effectiveJockeyCm,
              shuntClosed: effectiveShuntClosed,
            }}
            onToggleKey={handleToggleKey}
            onJockeyChange={handleJockeyChange}
            onToggleShunt={handleToggleShunt}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />
        </div>

        {/* Driver key + shunt key K toggles */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleToggleKey}>
            {effectiveKeyClosed ? 'Open driver key' : 'Close driver key'}
          </Button>
          <Button
            variant={effectiveShuntClosed ? 'mango' : 'secondary'}
            size="sm"
            sfx={false}
            disabled={isDemo}
            onClick={handleToggleShunt}
            className={
              'rounded-btn ' +
              (highlightTarget === 'pot-shunt-key' ? COACH_HIGHLIGHT : '')
            }
          >
            {effectiveShuntClosed ? 'Open shunt key K' : 'Close shunt key K'}
          </Button>
          <span className="mono-num text-xs font-bold text-ink-2">
            {effectiveShuntClosed ? 'K closed — shunt across cell' : 'K open — cell at full EMF'}
          </span>
        </div>

        {/* Shunt resistance box R steppers (whole-ohm dial) */}
        <div
          id="pot-rbox-stepper"
          role="group"
          aria-label="Shunt resistance box stepper"
          className="mt-3 flex flex-wrap items-center gap-1.5"
        >
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-5)}>
            −5 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(-1)}>
            −1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(1)}>
            +1 Ω
          </Button>
          <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeRBox(5)}>
            +5 Ω
          </Button>
        </div>

        {/* Shunt R slider (1-99 ohm, whole-ohm steps) */}
        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center justify-between gap-2 sm:w-32 sm:shrink-0">
            <label htmlFor="pot-rbox-slider" className="micro-label normal-case shrink-0">
              Shunt R
            </label>
            <span className="mono-num min-w-0 text-xs font-bold text-ink">
              {effectiveRBoxOhms.toFixed(0)} Ω
            </span>
          </div>
          <input
            id="pot-rbox-slider"
            type="range"
            min={POT_RBOX_MIN_OHMS}
            max={POT_RBOX_MAX_OHMS}
            step={1}
            value={effectiveRBoxOhms}
            disabled={isDemo}
            aria-label="Shunt resistance R in ohms"
            onChange={(e) => setSafeRBox(Number(e.target.value))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
        </div>

        <JockeyControls
          jockeyCm={effectiveJockeyCm}
          disabled={isDemo}
          highlighted={highlightTarget === 'mb-jockey-slider'}
          onJockeyChange={handleJockeyChange}
        />
      </div>

      <div className="rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <MeterDials
          preset={preset}
          meterValues={{ 'mb-galvanometer': displayedNeedleDiv }}
          examMode={isExam}
          disabled={isDemo || isExam}
          highlighted={highlightTarget === 'mb-bench-meters'}
          parallaxDeg={appliedParallaxDeg}
          onParallaxChange={handleParallaxChange}
        />
      </div>

      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        benchZeroText={'Bench resting zero: ' + formatSignedDiv(trueZeroErrorDiv)}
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
            True r ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.internalOhms.toFixed(1)} Ω
            </strong>
            {' · '}
            k ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.gradientVPerCm.toFixed(4)} V/cm
            </strong>
            {' · '}
            ε ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.cellEmfV.toFixed(2)} V
            </strong>
            {' · '}
            l₀ ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.openNullCm.toFixed(1)} cm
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
                      : !verdict.shuntClosedOk
                        ? 'shunt key was open'
                        : 'check R / l₀ / l / r'}
                  {entry && !verdict.reused
                    ? ' · truth R = ' +
                      entry.truth.rBoxOhms +
                      ' Ω, l₀ = ' +
                      entry.truth.l0Cm.toFixed(1) +
                      ' cm, l = ' +
                      entry.truth.lCm.toFixed(2) +
                      ' cm, K ' +
                      (entry.truth.shuntClosed ? 'closed' : 'open')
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
 * Keyed dispatcher: picks the preset bench for the lab (bridge default, potentiometer)
 * and remounts atomically when mode, seed, or resetSignal changes.
 */
function MetreBridgeInner(props: ApparatusContract) {
  const preset = getMetreBridgePreset(props.labId);
  if (preset.benchVariant === 'potentiometer') {
    return <PotentiometerBench {...props} preset={preset} />;
  }
  return <BridgeBench {...props} preset={preset} />;
}

/** Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically. */
export default function MetreBridge(props: ApparatusContract) {
  return (
    <MetreBridgeInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
