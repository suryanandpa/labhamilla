import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import { leastSquaresFit, type GraphPoint } from '@/apparatus/shared/graphMath';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord, ReadingValue } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { CircuitBenchSvg } from './CircuitBenchSvg';
import { MeterDials } from './MeterDials';
import { ReadingForm } from './ReadingForm';
import { CIRCUIT_COACH_STEPS, CIRCUIT_DEMO_FRAMES } from './circuitCoachSteps';
import {
  AMMETER_LC_MA,
  LEARN_WIRE,
  RHEOSTAT_MAX_OHMS,
  TRIAL_COUNT,
  VOLTMETER_LC_V,
  circuitOptionOrder,
  clampParallaxDeg,
  clampRheostatOhms,
  computeZeroErrorMa,
  currentAtA,
  displayedReadings,
  formatSignedMa,
  generateWire,
  gradeOhmsLawAttempt,
  initialParallaxDeg,
  parseCurrentA,
  parseReadingInUnit,
  parseVoltageV,
  parseZeroErrorInput,
  pickVivaPrompt,
  rheostatFloorOhms,
  voltageAcrossWire,
  composeResistivityInput,
  type CircuitFormulaChecks,
  type CircuitOptionId,
  type OhmsLawGradeResult,
} from './engine';

const EMPTY_FORMULAS: CircuitFormulaChecks = {
  ohmsLaw: false,
  slopeRule: false,
  resistivityFormulas: false,
  meanRule: false,
};

interface TrackedCircuitRow {
  recordId: string;
  trialSlot: number;
  currentRaw: string;
  voltageRaw: string;
  resistanceRaw: string;
  truthCurrentA: number;
  truthVoltageV: number;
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
  const absIntercept = Number.isFinite(intercept) ? Math.abs(intercept) : 0;
  const sign = intercept < -0.005 ? '-' : '+';
  return 'Best fit: V = ' + slopeText + ' I ' + sign + ' ' + absIntercept.toFixed(2);
}

function CircuitBenchInner({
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
}: ApparatusContract) {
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
    steps: CIRCUIT_COACH_STEPS,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the bench state is derived from demoStepIndex
  // during render (no internal timer, no effect-setState), so Prev / Next / Play move the bench.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), CIRCUIT_DEMO_FRAMES.length - 1);
  const demoFrame = CIRCUIT_DEMO_FRAMES[clampedDemoIndex] ?? CIRCUIT_DEMO_FRAMES[0];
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
      totalSteps: CIRCUIT_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= CIRCUIT_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemoIndex, demoFrame, onAutoDemoStateChange]);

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
    const correct = optionId === 'series-parallel';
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

  return (
    <div className="flex flex-col gap-4" data-circuit-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? (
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
      ) : null}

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
          keyClosed={effectiveKeyClosed}
          displayedCurrentA={displayed.displayedCurrentA}
          displayedVoltageV={displayed.displayedVoltageV}
          zeroErrorMa={trueZeroErrorMa}
          parallaxDeg={appliedParallaxDeg}
          examMode={isExam}
          disabled={isDemo}
          highlighted={highlightTarget === 'circuit-bench-meters'}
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
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        trueZeroErrorMa={trueZeroErrorMa}
        zeroChecked={zeroChecked}
        zeroErrorInput={zeroErrorInput}
        onZeroErrorInputChange={setZeroErrorInput}
        onSaveZeroError={handleSaveZeroError}
        zeroFeedback={zeroFeedback}
        formulaChecks={formulaChecks}
        onFormulaChecksChange={setFormulaChecks}
        optionOrder={optionOrder}
        circuitChoice={circuitChoice}
        onSelectCircuit={handleSelectCircuit}
        activeTrial={activeTrial}
        loggedSlots={loggedSlots}
        onSelectTrial={handleSelectTrial}
        currentInput={currentInput}
        voltageInput={voltageInput}
        resistanceInput={resistanceInput}
        onCurrentInputChange={setCurrentInput}
        onVoltageInputChange={setVoltageInput}
        onResistanceInputChange={setResistanceInput}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        meanResistanceRaw={meanResistanceRaw}
        areaRaw={areaRaw}
        resistivityRaw={resistivityRaw}
        rhoUnit={rhoUnit}
        onMeanResistanceChange={setMeanResistanceRaw}
        onAreaChange={setAreaRaw}
        onResistivityChange={setResistivityRaw}
        onRhoUnitChange={setRhoUnit}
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

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export default function CircuitBench(props: ApparatusContract) {
  return (
    <CircuitBenchInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
