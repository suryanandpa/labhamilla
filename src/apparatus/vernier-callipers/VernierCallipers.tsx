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
  MAX_OPEN_CM,
  MAX_PARALLAX_DEG,
  MEASURED_SLOT_IDS,
  SLOT_SPECS,
  applyZeroCorrection,
  blockVolumeCm3,
  clampJawGap,
  clampParallaxDeg,
  combineReading,
  computeParallaxShiftCm,
  computeScaleReading,
  computeZeroErrorCm,
  cylinderVolumeCm3,
  formatCm,
  formatSignedCm,
  generateSpecimen,
  getSlotTargetCm,
  gradeVernierAttempt,
  initialParallaxDeg,
  pickVivaPrompt,
  sphereVolumeCm3,
  toHundredths,
  type MeasuredSlotId,
  type VernierFormulaChecks,
  type VernierGradeResult,
  type VernierLoggedReading,
  type VernierSlotId,
  type VernierVolumeEntry,
} from './engine';
import { LoupeInset } from './LoupeInset';
import { ObjectTray } from './ObjectTray';
import { ReadingForm } from './ReadingForm';
import { VernierSvg } from './VernierSvg';
import { VERNIER_COACH_STEPS, VERNIER_DEMO_FRAMES } from './vernierCoachSteps';

const EMPTY_FORMULAS: VernierFormulaChecks = {
  lcFormula: false,
  readingFormula: false,
  zeroRule: false,
  volumeFormulas: false,
};

const EMPTY_VOLUMES: {
  sphere: VernierVolumeEntry;
  cylinder: VernierVolumeEntry;
  block: VernierVolumeEntry;
} = {
  sphere: { rawValue: '', unit: 'cm³' },
  cylinder: { rawValue: '', unit: 'cm³' },
  block: { rawValue: '', unit: 'cm³' },
};

interface TrackedVernierReading extends VernierLoggedReading {
  recordId: string;
}

function buildVernierRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-vc', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

function VernierCallipersInner({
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
  const trueZeroErrorCm = useMemo(
    () => computeZeroErrorCm(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(() => pickVivaPrompt(seed), [seed]);
  const trueVolumesCm3 = useMemo(() => {
    const d = specimen.dimensionsCm;
    return {
      sphere: sphereVolumeCm3(d['sphere-d']),
      cylinder: cylinderVolumeCm3(d['cylinder-d'], d['cylinder-h']),
      block: blockVolumeCm3(d['block-l'], d['block-b'], d['block-t']),
    };
  }, [specimen]);

  const [selectedSlot, setSelectedSlot] = useState<VernierSlotId>('zero-check');
  const [openedGapCm, setOpenedGapCm] = useState<number>(0);
  const [parallaxDeg, setParallaxDeg] = useState<number>(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [zeroChecked, setZeroChecked] = useState(false);
  const [formulaChecks, setFormulaChecks] = useState<VernierFormulaChecks>(EMPTY_FORMULAS);
  const [enteredLcCm, setEnteredLcCm] = useState('');
  const [enteredZeroErrorCm, setEnteredZeroErrorCm] = useState('');
  const [msrInput, setMsrInput] = useState('');
  const [vcInput, setVcInput] = useState('');
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedVernierReading[]>([]);
  const [volumes, setVolumes] = useState(EMPTY_VOLUMES);
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<VernierGradeResult | null>(null);
  const [loupeVisible, setLoupeVisible] = useState(true);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: VERNIER_COACH_STEPS,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the current frame is derived from demoStepIndex
  // during render (no internal timer, no effect-setState), so Prev / Next / Play move the jaws.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), VERNIER_DEMO_FRAMES.length - 1);
  const demoFrame = VERNIER_DEMO_FRAMES[clampedDemoIndex] ?? VERNIER_DEMO_FRAMES[0];
  const activeSlot: VernierSlotId = isDemo ? demoFrame.slotId : selectedSlot;
  const jawGapCm = isDemo
    ? clampJawGap(demoFrame.jawGapCm, getSlotTargetCm(specimen, demoFrame.slotId))
    : openedGapCm;

  const targetCm = getSlotTargetCm(specimen, activeSlot);
  const effectiveParallaxDeg = imperfections.parallaxOffset ? parallaxDeg : 0;
  const parallaxShiftCm = computeParallaxShiftCm(
    effectiveParallaxDeg,
    imperfections.parallaxOffset,
  );
  const scaleReading = computeScaleReading(jawGapCm, trueZeroErrorCm, parallaxShiftCm);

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
      totalSteps: VERNIER_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= VERNIER_DEMO_FRAMES.length - 1,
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
    (requestedCm: number) => {
      if (isDemo) return;
      const clamped = clampJawGap(requestedCm, targetCm);
      setOpenedGapCm(clamped);
    },
    [isDemo, targetCm],
  );

  const nudgeGap = (deltaCm: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setSafeGap(jawGapCm + deltaCm);
  };

  const handleSelectSlot = (nextSlot: VernierSlotId) => {
    if (isDemo) return;
    const nextTarget = getSlotTargetCm(specimen, nextSlot);
    setSelectedSlot(nextSlot);
    // Physically open jaws if switching to a larger object; never clip through it.
    setOpenedGapCm((current) => clampJawGap(current, nextTarget));
    setReadingFeedback(null);
  };

  const handleSnapToObject = () => {
    if (isDemo) return;
    setOpenedGapCm(targetCm);
    playSfx(isExam ? 'tactile-clack' : 'pop-bubble');
    if (activeSlot === 'zero-check' && targetCm === 0) {
      setReadingFeedback(
        isExam
          ? null
          : {
              tone: 'ok',
              text: 'Jaws closed! Check the loupe and save your signed zero error above.',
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
      setSafeGap(targetCm);
    } else if (event.key === 'End') {
      event.preventDefault();
      setSafeGap(MAX_OPEN_CM);
    }
  };

  const handleConfirmZeroCheck = (enteredCm: number) => {
    if (isDemo) return;
    if (jawGapCm > 0.005) {
      if (!isExam) {
        coach.reportMistake('forgot_zero_check');
        playSfx('coconut-bonk');
      }
      setReadingFeedback({
        tone: 'bad',
        text: isExam
          ? 'Close the jaws fully before recording zero error.'
          : 'Close the jaws to 0.00 cm first (Zero Check -> Snap to Object)!',
      });
      return;
    }

    const diffH = Math.abs(toHundredths(enteredCm) - toHundredths(trueZeroErrorCm));
    const signFlipped =
      trueZeroErrorCm !== 0 &&
      diffH > 0 &&
      Math.abs(toHundredths(enteredCm) + toHundredths(trueZeroErrorCm)) === 0;

    // Exam Test: save any attempt silently for grading (never leak the correct value).
    if (isExam) {
      setZeroChecked(true);
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      playSfx('tactile-clack');
      setReadingFeedback({ tone: 'ok', text: 'Zero error saved for this attempt.' });
      return;
    }

    // Guided Practice: Step 1 only completes on the exact signed zero error.
    if (signFlipped) {
      playSfx('coconut-bonk');
      coach.reportMistake('zero_sign_flipped');
      setReadingFeedback({
        tone: 'bad',
        text: 'Sign flipped! Right of main zero is +, left of main zero is −.',
      });
      return;
    }

    if (diffH === 0) {
      setZeroChecked(true);
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      coach.reportAction('setup_complete');
      playSfx('ding-sparkle');
      setReadingFeedback({
        tone: 'ok',
        text: 'Zero error (' + formatSignedCm(trueZeroErrorCm) + ' cm) confirmed! Pick Sphere d next.',
      });
      return;
    }

    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setReadingFeedback({
      tone: 'bad',
      text: 'Not quite — check the loupe at 0.00 cm and verify the sign & coinciding tick.',
    });
  };

  const handleLogReading = () => {
    if (activeSlot === 'zero-check') return;
    const msrVal = Number(msrInput.trim().replace(/\u2212/g, '-'));
    const vcVal = Number(vcInput.trim());

    if (
      msrInput.trim() === '' ||
      vcInput.trim() === '' ||
      !Number.isFinite(msrVal) ||
      !Number.isFinite(vcVal) ||
      !Number.isInteger(vcVal) ||
      vcVal < 0 ||
      vcVal > 9
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter a valid MSR (e.g. 2.1) and whole-number VC from 0 to 9.',
      });
      return;
    }

    const observedCm = combineReading(msrVal, vcVal);
    const enteredZeNum = Number(enteredZeroErrorCm.trim().replace(/\u2212/g, '-'));
    const zeForCalc = Number.isFinite(enteredZeNum) ? enteredZeNum : 0;
    const correctedCm = applyZeroCorrection(observedCm, zeForCalc);
    const spec = SLOT_SPECS[activeSlot];
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;

    const record = buildVernierRecord(labId, trial, {
      trial,
      dimension:
        spec.dimensionLabel +
        (zeForCalc !== 0 ? ' [corr ' + formatCm(correctedCm) + ' cm]' : ''),
      msr: msrVal.toFixed(1),
      vc: vcVal,
      reading: formatCm(observedCm),
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedVernierReading[] = [
      ...activeLoggedEntries,
      { recordId: record.id, slotId: activeSlot, correctedCm },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((e) => e.slotId)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({
        tone: 'ok',
        text: 'Trial ' + trial + ' logged (' + spec.label + ': ' + formatCm(observedCm) + ' cm).',
      });
      setMsrInput('');
      setVcInput('');
      return;
    }

    // Guided Practice feedback & classic blunder checks
    const trueObsH = toHundredths(targetCm) + toHundredths(trueZeroErrorCm) + toHundredths(parallaxShiftCm);
    const obsH = toHundredths(observedCm);
    const msrRightMistake = Math.abs(obsH - (trueObsH + 10)) <= 1;

    if (Math.abs(obsH - trueObsH) <= 2) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged ' +
          spec.label +
          ': ' +
          formatCm(observedCm) +
          ' cm (corrected ' +
          formatCm(correctedCm) +
          ' cm). ' +
          uniqueCount +
          ' of 6 slots done!',
      });
      setMsrInput('');
      setVcInput('');
    } else if (msrRightMistake) {
      playSfx('coconut-bonk');
      coach.reportMistake('msr_right');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but MSR looks 0.1 cm too high — read LEFT of the vernier 0 mark!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but check the jaw gap and loupe alignment again.',
      });
    }
  };

  const handleSubmitAttempt = () => {
    const result = gradeVernierAttempt({
      specimen,
      trueZeroErrorCm,
      formulaChecks,
      enteredLcCm,
      enteredZeroErrorCm,
      loggedReadings: activeLoggedEntries,
      volumes,
      vivaSelectedIndex,
      vivaCorrectIndex: vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        zeroErrorCm: formatSignedCm(trueZeroErrorCm),
      },
    });
  };

  const coachTargetSlot =
    coach.view.targetId?.startsWith('vernier-slot-')
      ? (coach.view.targetId.slice('vernier-slot-'.length) as VernierSlotId)
      : null;

  return (
    <div className="flex flex-col gap-4" data-vernier-apparatus="true">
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

      {/* Object Selector Tray (Zero Check + 6 measured slots) */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="micro-label">Pick object &amp; dimension</span>
        </div>
        <ObjectTray
          activeSlot={activeSlot}
          zeroChecked={zeroChecked}
          loggedSlots={loggedSlots}
          highlightSlotId={coachTargetSlot}
          examMode={isExam}
          disabled={isDemo}
          onSelect={handleSelectSlot}
        />
      </div>

      {/* Main 2D SVG Callipers + 4x Optical Loupe */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
          <VernierSvg
            slotId={activeSlot}
            jawGapCm={jawGapCm}
            targetCm={targetCm}
            scaleReading={scaleReading}
            examMode={isExam}
            highlightTarget={!isExam && !isDemo && coach.view.step?.id === 'vc-pick-sphere'}
            onDragGapCm={(nextGapCm) => setSafeGap(nextGapCm)}
            onJawClampHit={() => {
              if (!isDemo) playSfx('tactile-clack');
            }}
            className={isDemo ? 'pointer-events-none select-none' : undefined}
          />

          {/* Tactile mobile-first jaw controls (>= 44px touch targets) */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
            <DragHandle
              label="Nudge sliding jaw with arrow keys"
              orientation="horizontal"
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

            <Button variant="mango" size="sm" sfx={false} disabled={isDemo} onClick={handleSnapToObject}>
              <Magnet className="h-4 w-4" aria-hidden="true" />
              Snap to Object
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
              <label htmlFor="vernier-gap-slider" className="micro-label shrink-0">
                Slide jaw
              </label>
              {!isExam ? (
                <span className="mono-num min-w-0 text-xs font-bold text-ink">
                  Gap {formatCm(jawGapCm)} cm
                </span>
              ) : null}
            </div>
            <input
              id="vernier-gap-slider"
              type="range"
              min={targetCm}
              max={MAX_OPEN_CM}
              step={0.01}
              value={jawGapCm}
              disabled={isDemo}
              aria-label="Slide jaw gap"
              onChange={(e) => setSafeGap(Number(e.target.value))}
              className="h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
            />
          </div>

          {/* Parallax angle slider when Real Lab Mess-Ups -> parallaxOffset is ON */}
          {imperfections.parallaxOffset ? (
            <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-2.5">
              <label htmlFor="vernier-parallax-slider" className="micro-label shrink-0">
                Eye angle (parallax)
              </label>
              <input
                id="vernier-parallax-slider"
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
                {!isExam && parallaxShiftCm !== 0
                  ? ' (shift ' + formatSignedCm(parallaxShiftCm) + ' cm)'
                  : ''}
              </span>
            </div>
          ) : null}
        </div>

        {/* 4x optical alignment loupe */}
        <div className={loupeVisible ? 'flex justify-center' : 'hidden justify-center lg:flex'}>
          <LoupeInset scaleReading={scaleReading} examMode={isExam} />
        </div>
      </div>

      {/* Setup, Reading Entry, Volume & SI Checker, Viva & 18-Mark Submit */}
      <ReadingForm
        activeSlot={activeSlot}
        examMode={isExam}
        trueZeroErrorCm={trueZeroErrorCm}
        formulaChecks={formulaChecks}
        onFormulaChecksChange={setFormulaChecks}
        enteredLcCm={enteredLcCm}
        onEnteredLcChange={setEnteredLcCm}
        enteredZeroErrorCm={enteredZeroErrorCm}
        onEnteredZeroErrorChange={setEnteredZeroErrorCm}
        onConfirmZeroCheck={handleConfirmZeroCheck}
        msrInput={msrInput}
        onMsrInputChange={setMsrInput}
        vcInput={vcInput}
        onVcInputChange={setVcInput}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        loggedCount={loggedSlots.size}
        volumes={volumes}
        onVolumeChange={(body, next) => setVolumes((prev) => ({ ...prev, [body]: next }))}
        trueVolumesCm3={trueVolumesCm3}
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
            Signed Zero Error: <strong className="mono-num text-ink">{formatSignedCm(trueZeroErrorCm)} cm</strong>
            {' · '}
            Sphere V = <strong className="mono-num text-ink">{submittedResult.trueVolumesCm3.sphere.toFixed(2)} cm³</strong>
            {' · '}
            Cylinder V = <strong className="mono-num text-ink">{submittedResult.trueVolumesCm3.cylinder.toFixed(2)} cm³</strong>
            {' · '}
            Block V = <strong className="mono-num text-ink">{submittedResult.trueVolumesCm3.block.toFixed(2)} cm³</strong>
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {MEASURED_SLOT_IDS.map((slotId) => (
              <li
                key={slotId}
                className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
              >
                {SLOT_SPECS[slotId].label}: {formatCm(specimen.dimensionsCm[slotId])} cm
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
export default function VernierCallipers(props: ApparatusContract) {
  return (
    <VernierCallipersInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
