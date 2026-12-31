/**
 * Virtual Compound Microscope (app-virtual-microscope) — default export implementing
 * ApparatusContract for bot-01 (mitosis), bot-02 (dicot/monocot anatomy), bot-03 (anther C.S.)
 * and zoo-04 (stained animal tissue histology + six anatomy models).
 *
 * - Real open-licensed micrographs load lazily per slide via biology-shared/slideManifest.
 * - Controlled Watch How: bench state is derived from demoStepIndex during render (no timer).
 * - Real Lab Mess-Ups: imperfections.parallaxOffset adds a coverslip air bubble, drifted focus/brightness
 *   and off-centre stage, and is recorded in imperfectionsOn.
 * - Exam Test spoiler guard: hotspot tags, hints, model part labels and specimen credits are stripped from the DOM.
 * - Honest scoring: graded on a per-lab 4-checkpoint PRACTICE READINESS rubric (marks: null in the catalog).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, Microscope as MicroscopeIcon, RotateCcw } from 'lucide-react';
import { SlideInfoPopover, getSlideById, useSlideImage, type SlideManifestEntry } from '@/apparatus/biology-shared';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord, ReadingValue } from '@/types';
import { playSfx } from '@/utils/sfx';
import {
  brightnessScore,
  clampBrightness,
  clampCoarse,
  clampFine,
  clampPan,
  evaluateObservation,
  focusScore,
  getMicroscopeLab,
  gradeMicroscopeAttempt,
  initialMicroscopeState,
  isFocusLocked,
  practiceRubricFor,
  practiceRubricNoteFor,
  type MicroscopeState,
  type ObjectiveMagnification,
} from './engine';
import { AnatomyModels } from './AnatomyModels';
import { MicroscopeControls } from './MicroscopeControls';
import { MicroscopeReadingForm, type ReadingFeedback } from './MicroscopeReadingForm';
import { MicroscopeSvg } from './MicroscopeSvg';
import { coachStepsFor, demoFramesFor } from './microscopeCoachSteps';

interface TrackedObservationRow {
  recordId: string;
  hasSketchNote: boolean;
}

function VirtualMicroscopeInner({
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
  const lab = useMemo(() => getMicroscopeLab(labId), [labId]);
  const coachSteps = useMemo(() => coachStepsFor(labId), [labId]);
  const demoFrames = useMemo(() => demoFramesFor(labId), [labId]);
  const rubric = practiceRubricFor(labId);
  const rubricNote = practiceRubricNoteFor(labId);
  const imperfectionsOn = imperfections.parallaxOffset === true;

  // Starting bench state: clean unless Real Lab Mess-Ups is ON (seed-deterministic only).
  const initial = useMemo(() => initialMicroscopeState(seed, imperfectionsOn), [seed, imperfectionsOn]);
  const [bench, setBench] = useState<MicroscopeState>(() => ({
    objective: initial.objective,
    coarse: initial.coarse,
    fine: initial.fine,
    brightness: initial.brightness,
    panX: initial.panX,
    panY: initial.panY,
  }));

  // Exam Test starts with no slide selected so the student must choose one; practice opens the hero slide.
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(() =>
    isExam ? null : lab.defaultSlideId,
  );
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldIssues, setFieldIssues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<ReadingFeedback | null>(null);
  const [savedRows, setSavedRows] = useState<TrackedObservationRow[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [scannedAt10x, setScannedAt10x] = useState(false);
  const [movedStageOrLamp, setMovedStageOrLamp] = useState(false);
  const [workingReached, setWorkingReached] = useState(false);
  const [focusLockedAtWorking, setFocusLockedAtWorking] = useState(false);
  const serialRef = useRef(1);

  const coach = useCoachEngine({
    steps: coachSteps,
    mode,
    playSound: !isExam,
  });

  /* ------------------------- Watch How (controlled by workspace) ------------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? (demoFrames[0] as (typeof demoFrames)[number]);

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemoIndex,
      totalSteps: demoFrames.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= demoFrames.length - 1,
    });
  }, [isDemo, clampedDemoIndex, demoFrame, demoFrames, onAutoDemoStateChange]);

  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  const effectiveState: MicroscopeState = isDemo
    ? {
        objective: demoFrame.objective,
        coarse: demoFrame.coarse,
        fine: demoFrame.fine,
        brightness: demoFrame.brightness,
        panX: demoFrame.panX,
        panY: demoFrame.panY,
      }
    : bench;

  const focusLocked = isFocusLocked(effectiveState);
  const focusPercent = focusScore(effectiveState);
  const brightnessPercent = brightnessScore(effectiveState);

  /* ------------------------------ Slide + lazy image ------------------------------ */
  const slide: SlideManifestEntry | null = useMemo(() => {
    const id = selectedSlideId ?? (isDemo ? lab.defaultSlideId : null);
    return getSlideById(id) ?? null;
  }, [selectedSlideId, isDemo, lab.defaultSlideId]);
  const image = useSlideImage(slide);
  const imageUrl = slide && image.id === slide.id ? image.url : null;
  const imageError = slide && image.id === slide.id ? image.error : false;

  const slidesForLab = useMemo(
    () =>
      lab.slides
        .map((id) => getSlideById(id))
        .filter((entry): entry is SlideManifestEntry => Boolean(entry)),
    [lab.slides],
  );

  // Real Lab Mess-Ups: bubble sits in the field when the flag is ON (never in Watch How).
  const bubble = !isDemo && imperfectionsOn ? initial.bubble : null;

  // Keep saved row tracking honest if the student deletes or clears rows in the Observations tab.
  const activeSavedRows = useMemo(() => {
    const liveIds = new Set(sessionReadings.map((row) => row.id));
    return savedRows.filter((row) => liveIds.has(row.recordId));
  }, [savedRows, sessionReadings]);
  const savedCount = activeSavedRows.length;
  const validSavedCount = activeSavedRows.length;
  const hasSketchNote =
    activeSavedRows.some((row) => row.hasSketchNote) || (values.sketch_note ?? '').trim().length > 0;

  /* ------------------------------ Bench updates + milestones ------------------------------ */
  const updateBench = (patch: Partial<MicroscopeState>) => {
    if (isDemo) return;
    const nextPan = clampPan(patch.panX ?? bench.panX, patch.panY ?? bench.panY);
    const next: MicroscopeState = {
      objective: patch.objective ?? bench.objective,
      coarse: patch.coarse !== undefined ? clampCoarse(patch.coarse) : bench.coarse,
      fine: patch.fine !== undefined ? clampFine(patch.fine) : bench.fine,
      brightness: patch.brightness !== undefined ? clampBrightness(patch.brightness) : bench.brightness,
      panX: nextPan.x,
      panY: nextPan.y,
    };
    setBench(next);

    if (next.objective >= 40 && !workingReached) {
      setWorkingReached(true);
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
    }
    if (next.objective >= 40 && isFocusLocked(next) && !focusLockedAtWorking) {
      setFocusLockedAtWorking(true);
      onActionEvent('focus_locked');
      onCoachEvent('focus_locked');
      coach.reportAction('focus_locked');
      playSfx(isExam ? 'tactile-clack' : 'ding-sparkle');
    }
  };

  const handleSelectSlide = (slideId: string) => {
    if (isDemo) return;
    playSfx('whoosh-snap');
    setSelectedSlideId(slideId);
    setActiveHotspotId(null);
    setFieldIssues({});
    setFeedback(null);
  };

  const handleChangeObjective = (objective: ObjectiveMagnification) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    updateBench({ objective });
  };

  const handleChangeCoarse = (value: number) => {
    if (isDemo) return;
    updateBench({ coarse: value });
  };

  const handleChangeFine = (value: number) => {
    if (isDemo) return;
    updateBench({ fine: value });
  };

  const handleChangeBrightness = (value: number) => {
    if (isDemo) return;
    const clamped = clampBrightness(value);
    if (clamped !== bench.brightness) setMovedStageOrLamp(true);
    updateBench({ brightness: clamped });
  };

  const handleSetPan = (x: number, y: number) => {
    if (isDemo) return;
    const clamped = clampPan(x, y);
    if (clamped.x === bench.panX && clamped.y === bench.panY) return;
    setMovedStageOrLamp(true);
    if (bench.objective === 10 && slide) setScannedAt10x(true);
    updateBench({ panX: clamped.x, panY: clamped.y });
  };

  const handleNudgePan = (dx: number, dy: number) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    handleSetPan(bench.panX + dx, bench.panY + dy);
  };

  const handleSelectHotspot = (hotspotId: string) => {
    if (isDemo) return;
    const hotspot = lab.hotspots.find((item) => item.id === hotspotId);
    if (!hotspot) return;
    setActiveHotspotId(hotspotId);
    playSfx(isExam ? 'tactile-clack' : 'pop-bubble');
    if (hotspot.fill) {
      const fill = hotspot.fill;
      setValues((prev) => ({ ...prev, [fill.field]: fill.value }));
      setFieldIssues((prev) => {
        if (!(fill.field in prev)) return prev;
        const next = { ...prev };
        delete next[fill.field];
        return next;
      });
    }
  };

  const handleChangeValue = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldIssues((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Anatomy-model guided tap: pre-fills the slide / model row through the same fill path as hotspots.
  const handleGuidedModelFill = (fill: { slideOrModel: string; features: string }) => {
    if (isDemo || isExam) return;
    setValues((prev) => ({
      ...prev,
      slide_or_model: fill.slideOrModel,
      features: fill.features,
    }));
    setFieldIssues((prev) => {
      if (!('slide_or_model' in prev) && !('features' in prev)) return prev;
      const next = { ...prev };
      delete next.slide_or_model;
      delete next.features;
      return next;
    });
    setFeedback(null);
  };

  const handleResetView = () => {
    if (isDemo) return;
    playSfx('whoosh-snap');
    const clean = initialMicroscopeState(seed, false);
    updateBench({ coarse: clean.coarse, fine: clean.fine, brightness: clean.brightness, panX: 0, panY: 0 });
  };

  /* ------------------------------ Observations + submission ------------------------------ */
  const handleSaveObservation = () => {
    if (isDemo) return;
    if (!slide) {
      if (!isExam) playSfx('alla-thud');
      setFeedback({ tone: 'bad', text: 'Pick a slide first so there is something to observe.' });
      return;
    }
    const evaluation = evaluateObservation(labId, values);
    setFieldIssues(evaluation.issues);
    if (!evaluation.ok) {
      if (!isExam) playSfx('alla-thud');
      setFeedback({
        tone: 'bad',
        text: 'Almost! Fix the highlighted fields, then save the observation again.',
      });
      return;
    }

    const recordValues: Record<string, ReadingValue> = {};
    for (const field of lab.fields) {
      const raw = (values[field.key] ?? '').trim();
      if (field.kind === 'integer') {
        const num = Number(raw);
        recordValues[field.key] = Number.isFinite(num) ? num : raw;
      } else {
        recordValues[field.key] = raw;
      }
    }

    const serial = serialRef.current;
    serialRef.current += 1;
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(labId + '-ms', serial, timestamp),
      labId,
      timestamp,
      values: recordValues,
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextValidCount = validSavedCount + 1;
    coach.reportReadings(nextValidCount);
    setSavedRows((prev) => [
      ...prev,
      { recordId: record.id, hasSketchNote: (values.sketch_note ?? '').trim().length > 0 },
    ]);
    playSfx('ding-sparkle');
    setFeedback({
      tone: 'ok',
      text: isExam
        ? 'Observation saved to the table. Add your sketch remark, then submit.'
        : 'Observation saved! Valid observations: ' + nextValidCount + '. Add a sketch remark or submit when ready.',
    });
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const result = gradeMicroscopeAttempt({
      labId,
      focusLockedAtWorkingObjective: focusLockedAtWorking,
      scannedAtLowPower: scannedAt10x,
      movedStageOrLamp,
      validObservationCount: validSavedCount,
      hasSketchNote,
      submitted: true,
    });
    setSubmitted(true);
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn,
      notes: [...result.notes, result.readinessLabel],
      meta: {
        practiceChecklist: result.breakdown.earnedTotal + '/4',
        objective: effectiveState.objective + 'x',
        validObservations: validSavedCount,
        slideId: selectedSlideId ?? '',
      },
    });
    if (!isExam) playSfx('ding-sparkle');
  };

  const coachTargetId = !isExam && !isDemo ? coach.view.targetId ?? null : null;
  const referenceNotes = submitted ? lab.referenceNotes : [];

  return (
    <div className="flex flex-col gap-4" data-microscope-apparatus="true">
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

      {/* Slide tray + Slide Info popover (title/species/source hidden in Exam Test) */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="micro-label">Slide tray</span>
          <SlideInfoPopover slide={slide} examActive={isExam && !submitted} />
        </div>
        <div
          id="microscope-slide-picker"
          role="group"
          aria-label="Pick a slide"
          className={
            'flex flex-wrap gap-2 rounded-card ' +
            (coachTargetId === 'microscope-slide-picker'
              ? 'outline outline-[3px] outline-offset-2 outline-[#FFA559]'
              : '')
          }
        >
          {slidesForLab.map((entry) => {
            const active = slide?.id === entry.id;
            const slideHiddenInExam = isExam && !submitted;
            return (
              <Button
                key={entry.id}
                variant={active ? 'mango' : 'secondary'}
                size="sm"
                sfx={false}
                disabled={isDemo}
                aria-pressed={active}
                onClick={() => handleSelectSlide(entry.id)}
                className="max-w-full whitespace-normal text-left"
              >
                {slideHiddenInExam ? 'Slide ' + (slidesForLab.indexOf(entry) + 1) : entry.title}
              </Button>
            );
          })}
        </div>
        {!isExam && slide ? (
          <p className="text-xs font-semibold leading-relaxed text-ink-2">
            {slide.usage} <span className="text-ink-3">({slide.magnification})</span>
          </p>
        ) : null}
        {isExam && !submitted ? (
          <p className="text-xs font-semibold leading-relaxed text-ink-2">
            Exam Test: slide names are hidden until you submit. Pick a numbered slide and identify what you see.
          </p>
        ) : null}
      </div>

      {/* Main bench: SVG microscope + eyepiece on the left, tactile controls on the right */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-2">
          <MicroscopeSvg
            state={effectiveState}
            slide={slide}
            imageUrl={imageUrl}
            imageError={imageError}
            bubble={bubble}
            examMode={isExam}
            demoMode={isDemo}
            focusLocked={focusLocked}
            hotspots={lab.hotspots}
            activeHotspotId={activeHotspotId}
            onSelectHotspot={handleSelectHotspot}
            onPanChange={handleSetPan}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="subject">
              <MicroscopeIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {effectiveState.objective}× · {focusLocked ? 'Focused' : 'Blurry'}
            </Badge>
            <Badge tone="outline" mono>
              Focus {focusPercent}%
            </Badge>
            <Badge tone="outline" mono>
              Lamp {effectiveState.brightness}%
            </Badge>
            {imperfectionsOn && !isDemo ? (
              <Badge tone="warn">Real Lab Mess-Ups: bubble + drift</Badge>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              sfx={false}
              disabled={isDemo}
              onClick={handleResetView}
              className="ml-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset focus &amp; stage
            </Button>
          </div>
          <p className="text-[11px] font-semibold leading-snug text-ink-3">
            {isExam
              ? 'Drag the eyepiece field or use the stage handle to pan. Coarse focus finds the image; fine focus locks it.'
              : 'Drag the eyepiece field (or the orange handle) to pan the stage. Tap a yellow tag to tag the structure you are studying.'}
          </p>
        </div>

        <MicroscopeControls
          state={effectiveState}
          interactive={!isDemo}
          examMode={isExam}
          focusLocked={focusLocked}
          focusPercent={focusPercent}
          highlightTargetId={coachTargetId}
          onChangeObjective={handleChangeObjective}
          onChangeCoarse={handleChangeCoarse}
          onChangeFine={handleChangeFine}
          onChangeBrightness={handleChangeBrightness}
          onSetPan={handleSetPan}
          onNudgePan={handleNudgePan}
        />
      </div>

      <MicroscopeReadingForm
        lab={lab}
        examMode={isExam}
        disabled={isDemo}
        values={values}
        issues={fieldIssues}
        feedback={feedback}
        savedCount={savedCount}
        validSavedCount={validSavedCount}
        focusLockedAtWorkingObjective={focusLockedAtWorking}
        scannedAtLowPower={scannedAt10x}
        movedStageOrLamp={movedStageOrLamp}
        hasSketchNote={hasSketchNote}
        submitted={submitted}
        highlightTargetId={coachTargetId}
        onChangeValue={handleChangeValue}
        onSaveObservation={handleSaveObservation}
        onSubmitAttempt={handleSubmitAttempt}
      />

      {/* zoo-04 only: six original anatomy models below the bench (labels stripped in Exam Test) */}
      {lab.models && lab.models.length > 0 ? (
        <AnatomyModels
          labId={labId}
          models={lab.models}
          examActive={isExam && !submitted}
          interactive={!isDemo && !isExam}
          onGuidedFill={handleGuidedModelFill}
        />
      ) : null}

      {/* Honest rubric note + post-submit model observations (never shown before submission) */}
      <section
        aria-label="Practice readiness notes"
        className="rounded-card border-[2.5px] border-rim bg-elevated p-3.5 shadow-[0_3px_0_var(--shadow-ink)]"
      >
        <h3 className="font-display text-sm font-bold text-ink">How this bench is scored</h3>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">{rubricNote}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {rubric.map((item) => (
            <li
              key={item.id}
              className="rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-[11px] font-bold text-ink"
              title={item.hint}
            >
              {item.label}
            </li>
          ))}
        </ul>
        {referenceNotes.length > 0 ? (
          <div className="mt-3 border-t-2 border-line pt-2.5" data-reference-notes="true">
            <h4 className="font-display text-sm font-bold text-ink">Model observations</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs font-semibold leading-relaxed text-ink-2">
              {referenceNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] font-semibold text-ink-3">
              Lamp quality {brightnessPercent}% · focus quality {focusPercent}% at {effectiveState.objective}×.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export default function VirtualMicroscope(props: ApparatusContract) {
  return (
    <VirtualMicroscopeInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
