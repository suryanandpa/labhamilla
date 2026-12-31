import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Eye, Lightbulb, Magnet, ChevronLeft, ChevronRight } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { playSfx } from '@/utils/sfx';
import {
  CSD_COUNT,
  MAX_OPEN_MM,
  MAX_PARALLAX_DEG,
  MEASURED_SLOT_IDS,
  SLOT_SPECS,
  applyZeroCorrection,
  clampParallaxDeg,
  clampSpindleGap,
  combineMmReading,
  computeParallaxShiftMm,
  computeScaleMmReading,
  computeZeroErrorMm,
  formatMm,
  formatSignedMm,
  generateSpecimen,
  getSlotTargetMm,
  gradeSpherometerAttempt,
  initialParallaxDeg,
  meanDepressionMm,
  meanPlateThicknessMm,
  pickVivaPrompt,
  radiusOfCurvatureMm,
  toHundredths,
  type MeasuredSlotId,
  type SpherometerFormulaChecks,
  type SpherometerGradeResult,
  type SpherometerLoggedReading,
  type SpherometerRadiusEntry,
  type SpherometerSlotId,
} from './engine';
import { SpherometerLoupe } from './SpherometerLoupe';
import { BenchTray } from './BenchTray';
import { ReadingForm } from './ReadingForm';
import { SpherometerSvg } from './SpherometerSvg';
import { SPHEROMETER_COACH_STEPS, SPHEROMETER_DEMO_FRAMES } from './spherometerCoachSteps';

const EMPTY_FORMULAS: SpherometerFormulaChecks = {
  lcFormula: false,
  readingFormula: false,
  zeroRule: false,
  radiusFormula: false,
};

const EMPTY_RADIUS: SpherometerRadiusEntry = { rawValue: '', unit: 'mm' };

interface TrackedSpheReading extends SpherometerLoggedReading {
  recordId: string;
}

function buildSpherometerRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-sp', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

function SpherometerInner({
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

  const specimen = useMemo(() => generateSpecimen(seed, mode), [seed, mode]);
  const trueZeroErrorMm = useMemo(
    () => computeZeroErrorMm(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickVivaPrompt(seed), [seed]);
  const trueValues = useMemo(() => {
    const meanHMm = meanDepressionMm(specimen);
    return {
      meanPlateThicknessMm: meanPlateThicknessMm(specimen),
      meanHMm,
      radiusMm: radiusOfCurvatureMm(specimen.lMm, meanHMm),
    };
  }, [specimen]);

  const [selectedSlot, setSelectedSlot] = useState<SpherometerSlotId>('plane-ref');
  const [openedGapMm, setOpenedGapMm] = useState<number>(0);
  const [parallaxDeg, setParallaxDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [planeChecked, setPlaneChecked] = useState(false);
  const [formulaChecks, setFormulaChecks] = useState<SpherometerFormulaChecks>(EMPTY_FORMULAS);
  const [enteredLcMm, setEnteredLcMm] = useState('');
  const [enteredZeroErrorMm, setEnteredZeroErrorMm] = useState('');
  const [psrInput, setPsrInput] = useState('');
  const [csrInput, setCsrInput] = useState('');
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedSpheReading[]>([]);
  const [meanPlateRaw, setMeanPlateRaw] = useState('');
  const [meanHRaw, setMeanHRaw] = useState('');
  const [radius, setRadius] = useState<SpherometerRadiusEntry>(EMPTY_RADIUS);
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SpherometerGradeResult | null>(null);
  const [loupeVisible, setLoupeVisible] = useState(true);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: SPHEROMETER_COACH_STEPS,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the current frame is derived from demoStepIndex
  // during render (no internal timer, no effect-setState), so Prev / Next / Play lower the screw.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), SPHEROMETER_DEMO_FRAMES.length - 1);
  const demoFrame = SPHEROMETER_DEMO_FRAMES[clampedDemoIndex] ?? SPHEROMETER_DEMO_FRAMES[0];
  const activeSlot: SpherometerSlotId = isDemo ? demoFrame.slotId : selectedSlot;
  const gapMm = isDemo
    ? clampSpindleGap(demoFrame.valueMm, getSlotTargetMm(specimen, demoFrame.slotId))
    : openedGapMm;

  const targetMm = getSlotTargetMm(specimen, activeSlot);
  const effectiveParallaxDeg = imperfections.parallaxOffset ? parallaxDeg : 0;
  const parallaxShiftMm = computeParallaxShiftMm(
    effectiveParallaxDeg,
    imperfections.parallaxOffset,
  );
  const scaleReading = computeScaleMmReading(gapMm, trueZeroErrorMm, parallaxShiftMm);

  // Keep grading entries synced if the student deletes or clears rows in the Observations tab.
  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<MeasuredSlotId>(activeLoggedEntries.map((entry) => entry.slotId)),
    [activeLoggedEntries],
  );

  // Report the Watch How frame (index, total, caption) so AutoDemoBar + CoachBar stay in sync.
  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemoIndex,
      totalSteps: SPHEROMETER_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= SPHEROMETER_DEMO_FRAMES.length - 1,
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

  const setSafeGap = useCallback(
    (requestedMm: number) => {
      if (isDemo) return;
      const clamped = clampSpindleGap(requestedMm, targetMm);
      setOpenedGapMm(clamped);
    },
    [isDemo, targetMm],
  );

  const nudgeGap = (deltaMm: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setSafeGap(gapMm + deltaMm);
  };

  const handleSelectSlot = (nextSlot: SpherometerSlotId) => {
    if (isDemo) return;
    const nextTarget = getSlotTargetMm(specimen, nextSlot);
    setSelectedSlot(nextSlot);
    // Physically raise the screw if switching to a taller specimen; never clip through it.
    setOpenedGapMm((current) => clampSpindleGap(current, nextTarget));
    setReadingFeedback(null);
  };

  const handleSnapToSpecimen = () => {
    if (isDemo) return;
    setOpenedGapMm(targetMm);
    playSfx(isExam ? 'tactile-clack' : 'pop-bubble');
    if (activeSlot === 'plane-ref' && targetMm === 0) {
      setReadingFeedback(
        isExam
          ? null
          : {
              tone: 'ok',
              text: 'Tip touching the plane glass! Check the loupe and save your signed zero error above.',
            },
      );
    }
  };

  const handleDragKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      nudgeGap(step);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      nudgeGap(-step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setSafeGap(targetMm);
    } else if (event.key === 'End') {
      event.preventDefault();
      setSafeGap(MAX_OPEN_MM);
    }
  };

  const handleConfirmZeroCheck = (enteredMm: number) => {
    if (isDemo) return;
    if (gapMm > 0.005) {
      if (!isExam) {
        coach.reportMistake('forgot_zero_check');
        playSfx('coconut-bonk');
      }
      setReadingFeedback({
        tone: 'bad',
        text: isExam
          ? 'Lower the tip onto the plane glass before recording zero error.'
          : 'Bring the tip onto the plane glass first (Plane Ref → Snap to Specimen)!',
      });
      return;
    }

    const diffH = Math.abs(toHundredths(enteredMm) - toHundredths(trueZeroErrorMm));
    const signFlipped =
      trueZeroErrorMm !== 0 &&
      diffH > 0 &&
      Math.abs(toHundredths(enteredMm) + toHundredths(trueZeroErrorMm)) === 0;

    // Exam Test: save any attempt silently for grading (never leak the correct value).
    if (isExam) {
      setPlaneChecked(true);
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      playSfx('tactile-clack');
      setReadingFeedback({ tone: 'ok', text: 'Zero error saved for this attempt.' });
      return;
    }

    // Guided Practice: the plane-ref step completes only on the exact signed zero error.
    if (signFlipped) {
      playSfx('coconut-bonk');
      coach.reportMistake('zero_sign_flipped');
      setReadingFeedback({
        tone: 'bad',
        text: 'Sign flipped! Zero below the reference line is +, above the reference line is −.',
      });
      return;
    }

    if (diffH === 0) {
      setPlaneChecked(true);
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      coach.reportAction('setup_complete');
      playSfx('ding-sparkle');
      setReadingFeedback({
        tone: 'ok',
        text: 'Zero error (' + formatSignedMm(trueZeroErrorMm) + ' mm) confirmed! Pick Plate t (place 1) next.',
      });
      return;
    }

    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setReadingFeedback({
      tone: 'bad',
      text: 'Not quite — check the loupe on the plane glass and verify the sign & coinciding tick.',
    });
  };

  const handleLogReading = () => {
    if (activeSlot === 'plane-ref') return;
    const psrVal = Number(psrInput.trim().replace(/\u2212/g, '-'));
    const csrVal = Number(csrInput.trim());

    if (
      psrInput.trim() === '' ||
      csrInput.trim() === '' ||
      !Number.isFinite(psrVal) ||
      !Number.isFinite(csrVal) ||
      !Number.isInteger(csrVal) ||
      csrVal < 0 ||
      csrVal > CSD_COUNT - 1
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter a valid PSR (e.g. 4.0) and whole-number CSR from 0 to 99.',
      });
      return;
    }

    const observedMm = combineMmReading(psrVal, csrVal);
    const enteredZeNum = Number(enteredZeroErrorMm.trim().replace(/\u2212/g, '-'));
    const zeForCalc = Number.isFinite(enteredZeNum) ? enteredZeNum : 0;
    const correctedMm = applyZeroCorrection(observedMm, zeForCalc);
    const spec = SLOT_SPECS[activeSlot];
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;

    const record = buildSpherometerRecord(labId, trial, {
      trial,
      position:
        spec.dimensionLabel +
        (zeForCalc !== 0 ? ' [corr ' + formatMm(correctedMm) + ' mm]' : ''),
      psr: psrVal.toFixed(1),
      csr: csrVal,
      reading: formatMm(observedMm),
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedSpheReading[] = [
      ...activeLoggedEntries,
      { recordId: record.id, slotId: activeSlot, correctedMm },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((e) => e.slotId)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({
        tone: 'ok',
        text: 'Trial ' + trial + ' logged (' + spec.label + ': ' + formatMm(observedMm) + ' mm).',
      });
      setPsrInput('');
      setCsrInput('');
      return;
    }

    // Guided Practice feedback & classic blunder checks
    const trueObsH =
      toHundredths(targetMm) + toHundredths(trueZeroErrorMm) + toHundredths(parallaxShiftMm);
    const obsH = toHundredths(observedMm);
    const firedFullPitchHigh = Math.abs(obsH - (trueObsH + 100)) <= 2;

    if (Math.abs(obsH - trueObsH) <= 2) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged ' +
          spec.label +
          ': ' +
          formatMm(observedMm) +
          ' mm (corrected ' +
          formatMm(correctedMm) +
          ' mm). ' +
          uniqueCount +
          ' of 6 slots done!',
      });
      setPsrInput('');
      setCsrInput('');
    } else if (firedFullPitchHigh) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but PSR looks one full pitch (1 mm) too high — read the last full pitch-scale mark at the disc edge!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but check the pitch scale mark and the loupe alignment again.',
      });
    }
  };

  const handleSubmitAttempt = () => {
    const result = gradeSpherometerAttempt({
      specimen,
      trueZeroErrorMm,
      formulaChecks,
      enteredLcMm,
      enteredZeroErrorMm,
      loggedReadings: activeLoggedEntries,
      meanPlateRaw,
      meanHRaw,
      radius,
      vivaSelectedIndex,
      vivaCorrectIndex: vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const specimenSummary =
      'l ' +
      specimen.lMm.toFixed(1) +
      ' mm; ' +
      MEASURED_SLOT_IDS.map(
        (slotId) => SLOT_SPECS[slotId].shortLabel + ' ' + formatMm(specimen.dimensionsMm[slotId]),
      ).join(', ') +
      ' mm';

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueZeroErrorMm: formatSignedMm(trueZeroErrorMm),
        specimen: specimenSummary,
        lH: specimen.lH,
      },
    });
  };

  const coachTargetSlot =
    coach.view.targetId?.startsWith('sphe-slot-')
      ? (coach.view.targetId.slice('sphe-slot-'.length) as SpherometerSlotId)
      : null;

  return (
    <div className="flex flex-col gap-4" data-spherometer-apparatus="true">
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
        </div>
      ) : null}

      {/* Bench selector tray (Plane Ref + 6 measured slots) + examiner-supplied leg distance l */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="micro-label">Pick bench surface &amp; trial</span>
          <span
            id="sphe-l-badge"
            className="mono-num inline-flex min-h-11 items-center rounded-full border-2 border-rim bg-mango px-3.5 py-1 text-xs font-bold text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]"
          >
            Leg triangle side l = {specimen.lMm.toFixed(1)} mm (examiner-supplied)
          </span>
        </div>
        <BenchTray
          activeSlot={activeSlot}
          planeChecked={planeChecked}
          loggedSlots={loggedSlots}
          highlightSlotId={coachTargetSlot}
          examMode={isExam}
          disabled={isDemo}
          onSelect={handleSelectSlot}
        />
      </div>

      {/* Main 2D SVG spherometer + 4x optical loupe */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
          <SpherometerSvg
            slotId={activeSlot}
            gapMm={gapMm}
            targetMm={targetMm}
            scaleReading={scaleReading}
            examMode={isExam}
            onDragGapMm={(nextGapMm) => setSafeGap(nextGapMm)}
            onSpindleClampHit={() => {
              if (!isDemo) playSfx('tactile-clack');
            }}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />

          {/* Tactile mobile-first screw controls (>= 44px touch targets) */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
            <DragHandle
              label="Turn the circular disc with arrow keys"
              orientation="vertical"
              disabled={isDemo}
              onKeyDown={handleDragKeyDown}
            />

            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeGap(-0.1)}>
              −0.1
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeGap(-0.01)}>
              −0.01
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeGap(0.01)}>
              +0.01
            </Button>
            <Button variant="secondary" size="sm" sfx={false} disabled={isDemo} onClick={() => nudgeGap(0.1)}>
              +0.1
            </Button>

            <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleSnapToSpecimen}>
              <Magnet className="h-4 w-4" aria-hidden="true" />
              Snap to Specimen
            </Button>

            <Button
              variant="outline"
              size="sm"
              sfx={false}
              aria-pressed={loupeVisible}
              onClick={() => {
                playSfx('pop-bubble');
                setLoupeVisible((v) => !v);
              }}
              className="lg:hidden"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              {loupeVisible ? 'Hide loupe' : 'Show loupe'}
            </Button>
          </div>

          {/* Smooth range slider: label + readout stacked above the track on phones */}
          <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <label htmlFor="sphe-gap-slider" className="micro-label shrink-0">
                Lower screw
              </label>
              {!isExam ? (
                <span className="mono-num min-w-0 text-xs font-bold text-ink">
                  Descent {formatMm(gapMm)} mm
                </span>
              ) : null}
            </div>
            <input
              id="sphe-gap-slider"
              type="range"
              min={isExam ? 0 : targetMm}
              max={MAX_OPEN_MM}
              step={0.01}
              value={gapMm}
              disabled={isDemo}
              aria-label="Lower central screw"
              onChange={(e) => setSafeGap(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
            />
          </div>

          {/* Parallax angle slider when Real Lab Mess-Ups -> parallaxOffset is ON */}
          {imperfections.parallaxOffset ? (
            <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-2.5">
              <label htmlFor="sphe-parallax-slider" className="micro-label shrink-0">
                Eye angle (parallax)
              </label>
              <input
                id="sphe-parallax-slider"
                type="range"
                min={-MAX_PARALLAX_DEG}
                max={MAX_PARALLAX_DEG}
                step={1}
                value={parallaxDeg}
                onChange={(e) => setParallaxDeg(clampParallaxDeg(Number(e.target.value)))}
                disabled={isDemo}
                className="h-11 min-w-[120px] flex-1 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
              />
              <span className="mono-num shrink-0 text-xs font-bold text-ink">
                {parallaxDeg > 0 ? '+' : ''}
                {parallaxDeg}°
                {!isExam && parallaxShiftMm !== 0
                  ? ' (shift ' + formatSignedMm(parallaxShiftMm) + ' mm)'
                  : ''}
              </span>
            </div>
          ) : null}
        </div>

        {/* 4x optical circular-scale loupe */}
        <div className={loupeVisible ? 'flex justify-center' : 'hidden justify-center lg:flex'}>
          <SpherometerLoupe scaleReading={scaleReading} examMode={isExam} />
        </div>
      </div>

      {/* Setup, Reading Entry, Results & Units, Viva & 18-Mark Submit */}
      <ReadingForm
        activeSlot={activeSlot}
        examMode={isExam}
        trueZeroErrorMm={trueZeroErrorMm}
        formulaChecks={formulaChecks}
        onFormulaChecksChange={setFormulaChecks}
        enteredLcMm={enteredLcMm}
        onEnteredLcChange={setEnteredLcMm}
        enteredZeroErrorMm={enteredZeroErrorMm}
        onEnteredZeroErrorChange={setEnteredZeroErrorMm}
        onConfirmZeroCheck={handleConfirmZeroCheck}
        psrInput={psrInput}
        onPsrInputChange={setPsrInput}
        csrInput={csrInput}
        onCsrInputChange={setCsrInput}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        loggedCount={loggedSlots.size}
        meanPlateRaw={meanPlateRaw}
        meanHRaw={meanHRaw}
        radius={radius}
        onMeanPlateChange={setMeanPlateRaw}
        onMeanHChange={setMeanHRaw}
        onRadiusChange={setRadius}
        trueValues={trueValues}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= 6}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          aria-label="Reference dimensions and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">
            Signed Zero Error: <strong className="mono-num text-ink">{formatSignedMm(trueZeroErrorMm)} mm</strong>
            {' · '}
            Leg l = <strong className="mono-num text-ink">{submittedResult.trueValues.legMm.toFixed(1)} mm</strong>
            {' · '}
            Mean t = <strong className="mono-num text-ink">{submittedResult.trueValues.meanPlateThicknessMm.toFixed(2)} mm</strong>
            {' · '}
            Mean h = <strong className="mono-num text-ink">{submittedResult.trueValues.meanHMm.toFixed(2)} mm</strong>
            {' · '}
            R = <strong className="mono-num text-ink">{submittedResult.trueValues.radiusMm.toFixed(2)} mm</strong>
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {MEASURED_SLOT_IDS.map((slotId) => (
              <li
                key={slotId}
                className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
              >
                {SLOT_SPECS[slotId].label}: {formatMm(specimen.dimensionsMm[slotId])} mm
              </li>
            ))}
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
export default function Spherometer(props: ApparatusContract) {
  return (
    <SpherometerInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
