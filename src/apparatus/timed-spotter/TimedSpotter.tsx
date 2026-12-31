/**
 * Timed Spotter (app-timed-spotter) — default export implementing ApparatusContract for
 * `bot-04-plant-spotters` (5 plant spotters), `zoo-03-specimen-spotters` (8 animal specimen
 * photographs) and `bot-05-ecology-biotech-spotters` (6 ecology & biotechnology spotters).
 *
 * - Deck: lab-scoped cards lazy-load through biology-shared/slideManifest; card order and each
 *   station's answer-choice order are shuffled deterministically via mulberry32 (per-lab salts).
 * - Timer: optional 90 s practice timer, strict 120 s per station in Exam Test. Chip phases:
 *   Palm Green → Mango → Alert Red `#D6302C` with white text; `sizzle-warn` fires once under 20 s.
 * - Watch How: 5 deterministic frames per lab synced through `demoStepIndex` + `onAutoDemoStateChange`.
 * - Exam Test spoiler guard: while Exam Test is active the card is labelled "Spotter N", species/title/
 *   Wikimedia data are stripped, and model identifications, reference notes and credits unlock
 *   only after submission.
 * - Honest scoring: graded on a per-lab 4-checkpoint PRACTICE READINESS rubric (catalog `marks: null`).
 * - Real Lab Mess-Ups: the spotter labs support no imperfections, so `imperfectionsOn` is always false.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Leaf,
  Lightbulb,
  PawPrint,
  Save,
  Send,
  Timer,
} from 'lucide-react';
import {
  SlideInfoPopover,
  getSlideById,
  useSlideImage,
  type SlideManifestEntry,
} from '@/apparatus/biology-shared';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { ApparatusContract, ObservationRecord, ReadingValue } from '@/types';
import { playSfx } from '@/utils/sfx';
import { SpotterCard, SPOTTER_COACH_RING_CLASS } from './SpotterCard';
import { coachStepsFor, demoFramesFor } from './spotterCoachSteps';
import {
  PRACTICE_STATION_SECONDS,
  STATION_OUTCOME_LABEL,
  TIMER_PHASE_CLASSES,
  TIMER_PHASE_LABEL,
  buildSpotterDeck,
  emptyStationAnswer,
  evaluateSpotterObservation,
  formatClock,
  getSpotterInfo,
  getSpotterLab,
  gradeSpotterAttempt,
  optionLabelFor,
  practiceRubricFor,
  practiceRubricNoteFor,
  redactSlideForExam,
  shouldPlaySizzleWarn,
  stationOutcome,
  stationSecondsForMode,
  timerPhase,
  validatorsFor,
  type SpotterStation,
  type StationAnswer,
} from './engine';

interface TrackedRow {
  recordId: string;
  stationSlideId: string;
}

type NotebookDraft = Record<string, string>;

type Feedback = { tone: 'ok' | 'bad'; text: string };

const INPUT_CLASS =
  'min-h-11 w-full rounded-btn border-[2.5px] border-rim bg-card px-3 py-2 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:cursor-not-allowed disabled:opacity-60 read-only:bg-subtle aria-[invalid=true]:border-[color:var(--alert)]';

const COACH_RING_CLASS = SPOTTER_COACH_RING_CLASS;

function TimedSpotterInner({
  labId,
  mode,
  seed,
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
  const stationSeconds = stationSecondsForMode(mode);
  const lab = useMemo(() => getSpotterLab(labId), [labId]);
  const coachSteps = useMemo(() => coachStepsFor(labId), [labId]);
  const demoFrames = useMemo(() => demoFramesFor(labId), [labId]);
  const validators = useMemo(() => validatorsFor(labId), [labId]);
  const rubric = practiceRubricFor(labId);
  const rubricNote = practiceRubricNoteFor(labId);
  const subjectWord = lab.subject === 'zoology' ? 'Zoology' : 'Botany';
  const deck = useMemo(() => buildSpotterDeck(seed, labId), [seed, labId]);

  const coach = useCoachEngine({
    steps: coachSteps,
    mode,
    playSound: !isExam,
  });

  /* ------------------------------ State ------------------------------ */
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StationAnswer>>({});
  const [drafts, setDrafts] = useState<Record<string, NotebookDraft>>({});
  const [fieldIssues, setFieldIssues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [savedRows, setSavedRows] = useState<TrackedRow[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [remaining, setRemaining] = useState(stationSeconds);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const serialRef = useRef(1);
  const prevRemainingRef = useRef(stationSeconds);
  const sizzleFiredRef = useRef(false);

  /* --------------------------- Watch How frames --------------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame =
    demoFrames[clampedDemoIndex] ??
    (demoFrames[0] as (typeof demoFrames)[number]);

  const demoStation = useMemo<SpotterStation>(() => {
    const found = deck.find((item) => item.slideId === demoFrame.slideId);
    return found ?? (deck[0] as SpotterStation);
  }, [deck, demoFrame.slideId]);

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

  /* ------------------------- Current station + slide ------------------------- */
  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, deck.length - 1));
  const station = isDemo ? demoStation : (deck[safeIndex] as SpotterStation);
  const displayPosition = isDemo ? clampedDemoIndex + 1 : safeIndex + 1;
  const currentSlideId = isDemo ? demoFrame.slideId : station.slideId;

  const slide = useMemo<SlideManifestEntry | null>(
    () => getSlideById(currentSlideId) ?? null,
    [currentSlideId],
  );
  const image = useSlideImage(slide);
  const imageUrl = slide && image.id === slide.id ? image.url : null;
  const imageError = slide && image.id === slide.id ? image.error : false;
  const loading = Boolean(slide) && !imageUrl && !imageError;

  const currentAnswer = answers[currentSlideId] ?? emptyStationAnswer();
  const reveal = isDemo || (isExam ? submitted : currentAnswer.locked);
  const hideSpecimen = !reveal;

  const meta = useMemo(
    () =>
      slide
        ? redactSlideForExam(slide, { hideSpecimen, position: displayPosition })
        : null,
    [slide, hideSpecimen, displayPosition],
  );

  const selectedOptionId = isDemo ? demoFrame.selectedOptionId : currentAnswer.selectedOptionId;
  const selectedLabel = selectedOptionId
    ? getSpotterInfo(selectedOptionId)?.species ?? optionLabelFor(selectedOptionId)
    : '';
  const draft: NotebookDraft = drafts[currentSlideId] ?? {};
  const info = reveal ? getSpotterInfo(currentSlideId) : null;
  const outcome =
    reveal && !isDemo && slide
      ? stationOutcome({ correctOptionId: currentSlideId }, answers[currentSlideId])
      : null;

  /* --------------------------- Observation tracking --------------------------- */
  const activeSavedRows = useMemo(() => {
    const liveIds = new Set(sessionReadings.map((row) => row.id));
    return savedRows.filter((row) => liveIds.has(row.recordId));
  }, [savedRows, sessionReadings]);
  const savedCount = activeSavedRows.length;
  const validSavedCount = activeSavedRows.length;
  const currentStationSaved = activeSavedRows.some((row) => row.stationSlideId === currentSlideId);

  const progress = useMemo(() => {
    let correct = 0;
    let answered = 0;
    let timedOut = 0;
    for (const item of deck) {
      const answer = answers[item.slideId];
      if (answer?.timedOut) timedOut += 1;
      if (answer?.selectedOptionId) {
        answered += 1;
        if (answer.selectedOptionId === item.correctOptionId) correct += 1;
      }
    }
    return { correct, answered, timedOut };
  }, [deck, answers]);

  const noteStats = useMemo(() => {
    let characterNotes = 0;
    let secondaryNotes = 0;
    let importanceNotes = 0;
    for (const item of deck) {
      const entry = drafts[item.slideId] ?? {};
      for (const field of lab.fields) {
        if (field.validatorKey === 'characters' && validators.characters(entry[field.key])) {
          characterNotes += 1;
        } else if (field.validatorKey === 'secondary' && validators.secondary(entry[field.key])) {
          secondaryNotes += 1;
        } else if (field.validatorKey === 'importance' && validators.importance(entry[field.key])) {
          importanceNotes += 1;
        }
      }
    }
    return { characterNotes, secondaryNotes, importanceNotes };
  }, [deck, drafts, lab.fields, validators]);

  /* ------------------------------ Timer ------------------------------ */
  const timerActive =
    !isDemo &&
    !submitted &&
    !currentAnswer.locked &&
    (isExam || timerEnabled) &&
    remaining > 0;

  // One-second station countdown: ticks only while the station is unlocked and the timer runs.
  useEffect(() => {
    if (!timerActive) return;
    const id = window.setTimeout(() => {
      if (remaining <= 1) {
        setRemaining(0);
        setAnswers((prev) => {
          const existing = prev[currentSlideId] ?? emptyStationAnswer();
          if (existing.locked) return prev;
          return { ...prev, [currentSlideId]: { ...existing, locked: true, timedOut: true } };
        });
        playSfx('coconut-bonk');
      } else {
        setRemaining(remaining - 1);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [timerActive, remaining, currentSlideId]);

  // `sizzle-warn` plays exactly once per station when the clock crosses under 20 s.
  useEffect(() => {
    const previous = prevRemainingRef.current;
    prevRemainingRef.current = remaining;
    if (isDemo || submitted || !timerActive) return;
    if (shouldPlaySizzleWarn(previous, remaining, sizzleFiredRef.current)) {
      sizzleFiredRef.current = true;
      playSfx('sizzle-warn');
    }
  }, [remaining, isDemo, submitted, timerActive]);

  /* ------------------------------ Handlers ------------------------------ */
  const lockStation = (slideId: string, timedOut = false) => {
    setAnswers((prev) => {
      const existing = prev[slideId] ?? emptyStationAnswer();
      if (existing.locked) return prev;
      return {
        ...prev,
        [slideId]: { ...existing, locked: true, timedOut: existing.timedOut || timedOut },
      };
    });
  };

  const goToStation = (nextIndex: number) => {
    const bounded = Math.min(Math.max(0, nextIndex), Math.max(0, deck.length - 1));
    setCurrentIndex(bounded);
    setRemaining(stationSeconds);
    prevRemainingRef.current = stationSeconds;
    sizzleFiredRef.current = false;
    setFieldIssues({});
    setFeedback(null);
  };

  const handleSelectOption = (optionId: string) => {
    if (isDemo || submitted || currentAnswer.locked) return;
    playSfx(isExam ? 'tactile-clack' : 'pop-bubble');
    setAnswers((prev) => {
      const existing = prev[currentSlideId] ?? emptyStationAnswer();
      if (existing.locked) return prev;
      return { ...prev, [currentSlideId]: { ...existing, selectedOptionId: optionId } };
    });
    setFieldIssues((prev) => {
      if (!('spotter' in prev)) return prev;
      const next = { ...prev };
      delete next.spotter;
      return next;
    });
    setFeedback(null);
  };

  const handleChangeField = (key: string, value: string) => {
    if (isDemo) return;
    setDrafts((prev) => {
      const existing = prev[currentSlideId] ?? {};
      return { ...prev, [currentSlideId]: { ...existing, [key]: value } };
    });
    setFieldIssues((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleToggleTimer = () => {
    if (isExam || isDemo || submitted) return;
    playSfx('tactile-clack');
    setTimerEnabled((value) => !value);
  };

  const handleSaveObservation = () => {
    if (isDemo) return;
    if (currentAnswer.timedOut) {
      if (!isExam) playSfx('alla-thud');
      setFeedback({ tone: 'bad', text: 'Time is up for this station — move to the next spotter.' });
      return;
    }
    const values: Record<string, ReadingValue> = { spotter: selectedLabel };
    for (const field of lab.fields) {
      if (field.key === 'spotter') continue;
      values[field.key] = (draft[field.key] ?? '').trim();
    }
    const evaluation = evaluateSpotterObservation(labId, values);
    setFieldIssues(evaluation.issues);
    if (!evaluation.ok) {
      if (!isExam) playSfx('alla-thud');
      setFeedback({
        tone: 'bad',
        text: isExam
          ? 'Some fields still need a valid entry. Fix the highlighted fields and save again.'
          : 'Almost! Fix the highlighted fields, then save the observation again.',
      });
      return;
    }

    const serial = serialRef.current;
    serialRef.current += 1;
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(labId + '-spotter', serial, timestamp),
      labId,
      timestamp,
      values,
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextValidCount = validSavedCount + 1;
    coach.reportReadings(nextValidCount);
    setSavedRows((prev) => [
      ...prev,
      { recordId: record.id, stationSlideId: currentSlideId },
    ]);
    playSfx('ding-sparkle');
    setFeedback({
      tone: 'ok',
      text: isExam
        ? 'Observation saved to the table. Move to the next spotter or submit.'
        : 'Observation saved! Valid observations: ' +
          nextValidCount +
          '. Lock your identification or move to the next spotter.',
    });
  };

  const handleCheckAnswer = () => {
    if (isDemo || isExam || submitted || currentAnswer.locked) return;
    if (!currentAnswer.selectedOptionId) {
      playSfx('alla-thud');
      setFieldIssues((prev) => ({ ...prev, spotter: 'Pick an identification option first.' }));
      setFeedback({ tone: 'bad', text: 'Pick one identification from the options above, then check it.' });
      return;
    }
    const correct = currentAnswer.selectedOptionId === station.correctOptionId;
    lockStation(currentSlideId, false);
    setFieldIssues((prev) => {
      if (!('spotter' in prev)) return prev;
      const next = { ...prev };
      delete next.spotter;
      return next;
    });
    setFeedback({
      tone: correct ? 'ok' : 'bad',
      text: correct
        ? 'Correct! ' +
          optionLabelFor(currentSlideId) +
          ' locked. Save your observation, then move to the next spotter.'
        : 'Not quite — the model identification is revealed below. Note its characters, then move to the next spotter.',
    });
    playSfx(correct ? 'ding-sparkle' : 'coconut-bonk');
  };

  const handleNextStation = () => {
    if (isDemo || submitted) return;
    if (safeIndex >= deck.length - 1) return;
    if (!currentAnswer.locked) lockStation(currentSlideId, false);
    setFieldIssues({});
    setFeedback(null);
    playSfx('whoosh-snap');
    goToStation(safeIndex + 1);
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const result = gradeSpotterAttempt({
      labId,
      correctIdentifications: progress.correct,
      answeredStations: progress.answered,
      timedOutStations: progress.timedOut,
      characterNotes: noteStats.characterNotes,
      groupNotes: noteStats.secondaryNotes,
      importanceNotes: noteStats.importanceNotes,
      savedObservations: validSavedCount,
      submitted: true,
      totalStations: deck.length,
    });
    setAnswers((prev) => {
      const next: Record<string, StationAnswer> = { ...prev };
      for (const item of deck) {
        const existing = next[item.slideId] ?? emptyStationAnswer();
        next[item.slideId] = { ...existing, locked: true };
      }
      return next;
    });
    setSubmitted(true);
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: false,
      notes: [...result.notes, result.readinessLabel],
      meta: {
        practiceChecklist: result.breakdown.earnedTotal + '/4',
        correctIdentifications: progress.correct + '/' + deck.length,
        answeredStations: progress.answered,
        timedOutStations: progress.timedOut,
        savedObservations: validSavedCount,
        stationTimerSeconds: stationSeconds,
        spotterDeck: deck.map((item) => item.slideId).join(' > '),
      },
    });
    if (!isExam) playSfx('ding-sparkle');
  };

  /* ------------------------------ Render ------------------------------ */
  const coachTargetId = !isExam && !isDemo ? (coach.view.targetId ?? null) : null;
  const referenceNotes = submitted ? lab.referenceNotes : [];
  const displayedRemaining = isDemo ? demoFrame.remainingSeconds : remaining;
  const phase = timerPhase(displayedRemaining);
  const checklist = [
    { id: 'identify', label: 'Identification chosen', done: selectedOptionId !== null },
    ...lab.fields
      .filter((field) => field.key !== 'spotter')
      .map((field) => ({
        id: field.key,
        label: field.label + ' written',
        done: validators[field.validatorKey](draft[field.key] ?? ''),
      })),
    { id: 'saved', label: 'Observation saved for this spotter', done: currentStationSaved },
  ];
  const examNotebookHint =
    lab.labId === 'zoo-03-specimen-spotters'
      ? 'Record your identification, characters, adaptation and importance for this spotter. Rows appear in the Observations tab.'
      : lab.labId === 'bot-05-ecology-biotech-spotters'
        ? 'Record your identification, characters and significance for this spotter. Rows appear in the Observations tab.'
        : 'Record your identification, characters and group for this spotter. Rows appear in the Observations tab.';

  return (
    <div className="flex flex-col gap-4" data-timed-spotter-apparatus="true">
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

      {/* Station header: neutral station badge, phase-coloured timer chip + Slide Info popover */}
      <div className="rounded-card border-[2.5px] border-rim bg-elevated p-3 shadow-[0_3px_0_var(--shadow-ink)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="subject">
              {lab.subject === 'zoology' ? (
                <PawPrint className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isExam ? 'Exam Test' : isDemo ? 'Watch How' : 'Guided Practice'}
            </Badge>
            <Badge tone="outline" mono>
              {'Spotter ' + displayPosition + ' / ' + deck.length}
            </Badge>
            <span
              role="timer"
              aria-label={'Station time remaining ' + formatClock(displayedRemaining)}
              className={
                'inline-flex items-center gap-1.5 rounded-full border-2 border-rim px-2.5 py-0.5 font-display text-xs font-semibold ' +
                TIMER_PHASE_CLASSES[phase]
              }
            >
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="mono-num">{formatClock(displayedRemaining)}</span>
            </span>
            <span className="text-[11px] font-bold text-ink-3">{TIMER_PHASE_LABEL[phase]}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isExam && !isDemo ? (
              <Button
                variant={timerEnabled ? 'secondary' : 'soft'}
                size="sm"
                sfx={false}
                disabled={submitted}
                onClick={handleToggleTimer}
              >
                <Timer className="h-4 w-4" aria-hidden="true" />
                {timerEnabled
                  ? 'Pause ' + PRACTICE_STATION_SECONDS + ' s timer'
                  : 'Start ' + PRACTICE_STATION_SECONDS + ' s timer'}
              </Button>
            ) : null}
            <SlideInfoPopover
              slide={slide}
              examActive={hideSpecimen}
              hideReason={isExam ? 'exam' : 'guided'}
            />
          </div>
        </div>
        <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">
          {isExam
            ? 'Exam Test: strict 120 s per station. Identify each spotter from its image — names and full credits unlock after you submit.'
            : isDemo
              ? 'Watch How: five deterministic spotter frames. The timer chip moves from Palm Green through Mango to Alert Red under 20 s.'
              : timerEnabled
                ? 'Practice timer is running: 90 s per station. Check your identification before the clock runs out.'
                : 'Practice timer is off. Start the optional 90 s station timer whenever you want exam-style pace.'}
        </p>
        {currentAnswer.timedOut && !isDemo && !submitted ? (
          <p
            role="status"
            className="mt-2 rounded-btn border-2 border-[color:var(--alert)] bg-[color:var(--alert-soft,#FDECEA)] px-3 py-2 text-xs font-bold text-ink"
          >
            Time up for this station. Move to the next spotter when you are ready.
          </p>
        ) : null}
      </div>

      {slide && meta ? (
        <SpotterCard
          meta={meta}
          position={displayPosition}
          total={deck.length}
          imageUrl={imageUrl}
          imageError={imageError}
          loading={loading}
          optionIds={station.optionIds}
          selectedOptionId={selectedOptionId}
          locked={isDemo || submitted || currentAnswer.locked}
          interactive={!isDemo && !submitted && !currentAnswer.locked}
          reveal={reveal}
          info={info}
          outcome={outcome}
          examMode={isExam}
          highlightCard={coachTargetId === 'spotter-card'}
          highlightOptions={coachTargetId === 'spotter-options'}
          onSelectOption={handleSelectOption}
        />
      ) : (
        <p className="rounded-card border-[2.5px] border-rim bg-card p-4 text-sm font-bold text-ink">
          Spotter card unavailable.
        </p>
      )}

      {/* Observation notebook: exact per-lab catalog keys in order */}
      <section
        id="spotter-notebook"
        aria-label="Observation notebook"
        className={
          'rounded-card border-[2.5px] border-rim bg-card p-3.5 shadow-[0_3px_0_var(--shadow-ink)] ' +
          (coachTargetId === 'spotter-notebook' ? COACH_RING_CLASS : '')
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">Observation notebook</h3>
          <span className="mono-num text-xs font-bold text-ink-3">
            Saved {savedCount} {savedCount === 1 ? 'row' : 'rows'}
          </span>
        </div>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
          {isExam ? examNotebookHint : lab.taskBrief}
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {lab.fields.map((field) => {
            const id = 'spotter-field-' + field.key;
            const issue = fieldIssues[field.key];
            const showHelper = !isExam && Boolean(field.helper);
            const helperId = showHelper ? id + '-helper' : undefined;
            const errorId = issue ? id + '-error' : undefined;
            const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined;
            const isSpotterField = field.key === 'spotter';
            const value = isSpotterField ? selectedLabel : draft[field.key] ?? '';
            const placeholder = isExam
              ? isSpotterField
                ? 'Select an identification'
                : 'Type your answer'
              : field.placeholder;
            const fieldDisabled = isSpotterField
              ? isDemo || submitted
              : isDemo || submitted || currentAnswer.timedOut;

            return (
              <div key={field.key}>
                <label htmlFor={id} className="micro-label">
                  {field.label}
                  <span className="text-accent-text" aria-hidden="true">
                    {' '}*
                  </span>
                </label>
                <input
                  id={id}
                  type="text"
                  autoComplete="off"
                  spellCheck={!isSpotterField}
                  value={value}
                  placeholder={placeholder}
                  readOnly={isSpotterField}
                  disabled={fieldDisabled}
                  aria-required={field.required || undefined}
                  aria-invalid={issue ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={
                    isSpotterField
                      ? undefined
                      : (event) => handleChangeField(field.key, event.target.value)
                  }
                  className={INPUT_CLASS + ' mt-1'}
                />
                {showHelper ? (
                  <p id={helperId} className="mt-1 text-[11px] font-semibold leading-snug text-ink-3">
                    {field.helper}
                  </p>
                ) : null}
                {issue ? (
                  <p
                    id={errorId}
                    className="mt-1 text-[11px] font-bold leading-snug text-[color:var(--alert)]"
                  >
                    {issue}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        {feedback ? (
          <p
            role="status"
            className={
              'mt-3 rounded-btn border-2 px-3 py-2 text-xs font-bold leading-relaxed ' +
              (feedback.tone === 'ok'
                ? 'border-[color:var(--palm)] bg-[color:var(--palm-soft,#EAF8EC)] text-ink'
                : 'border-[color:var(--alert)] bg-[color:var(--alert-soft,#FDECEA)] text-ink')
            }
          >
            {feedback.text}
          </p>
        ) : null}

        {!isExam ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Practice readiness checkpoints">
            {checklist.map((item) => (
              <li
                key={item.id}
                className={
                  'inline-flex items-center gap-1.5 rounded-full border-2 border-rim px-2.5 py-1 text-[11px] font-bold ' +
                  (item.done ? 'bg-[#1DB954] text-[#1A1412]' : 'bg-subtle text-ink-2')
                }
              >
                {item.done ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {item.label}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <Button
            variant="mango"
            size="md"
            disabled={isDemo || submitted || currentAnswer.timedOut}
            onClick={handleSaveObservation}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Save observation
          </Button>
          {!isExam ? (
            <Button
              variant="secondary"
              size="md"
              disabled={isDemo || submitted || currentAnswer.locked}
              onClick={handleCheckAnswer}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Check answer
            </Button>
          ) : null}
          {safeIndex < deck.length - 1 || isDemo ? (
            <Button
              variant="outline"
              size="md"
              disabled={isDemo || submitted}
              onClick={handleNextStation}
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              Next spotter
            </Button>
          ) : null}
          <Button variant="primary" size="md" disabled={isDemo} onClick={handleSubmitAttempt}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitted ? 'Submit again' : 'Submit Attempt'}
          </Button>
          <span className="text-[11px] font-semibold leading-snug text-ink-3">
            {isExam
              ? 'Practice readiness is scored on 4 checkpoints. ' + subjectWord + ' sub-marks await the official DHSE circular.'
              : 'Ready when the 4 practice checkpoints are ticked.'}
          </span>
        </div>
      </section>

      {/* Honest rubric note + post-submit model observations (never shown before submission) */}
      <section
        aria-label="Practice readiness notes"
        className="rounded-card border-[2.5px] border-rim bg-elevated p-3.5 shadow-[0_3px_0_var(--shadow-ink)]"
      >
        <h3 className="font-display text-sm font-bold text-ink">How this bench is scored</h3>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
          {rubricNote}
        </p>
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
          </div>
        ) : null}
      </section>

      {/* Post-submit review: identifications, outcomes and full credits unlock only now */}
      {submitted && !isDemo ? (
        <section
          aria-label="Spotter review"
          data-spotter-review="true"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-3.5 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-sm font-bold text-ink">Spotter review</h3>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
            Every card, your answer and the full image credits are now unlocked.
          </p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {deck.map((item, index) => {
              const entry = getSlideById(item.slideId) ?? null;
              const itemInfo = getSpotterInfo(item.slideId);
              const answer = answers[item.slideId];
              const result = stationOutcome(item, answer);
              const chosen = answer?.selectedOptionId
                ? optionLabelFor(answer.selectedOptionId)
                : 'No answer';
              return (
                <li
                  key={item.slideId}
                  className="rounded-btn border-2 border-line-strong bg-card p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold text-ink">
                      {'Spotter ' + (index + 1) + ' · ' + (entry?.title ?? item.slideId)}
                    </p>
                    <Badge
                      tone={
                        result === 'correct' ? 'ok' : result === 'wrong' ? 'bad' : 'neutral'
                      }
                    >
                      {STATION_OUTCOME_LABEL[result]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
                    {itemInfo ? itemInfo.species + ' · ' + itemInfo.group : item.slideId}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink-3">Your answer: {chosen}</p>
                  {entry ? (
                    <SlideInfoPopover slide={entry} examActive={false} className="mt-2" />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export default function TimedSpotter(props: ApparatusContract) {
  return (
    <TimedSpotterInner
      key={props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
