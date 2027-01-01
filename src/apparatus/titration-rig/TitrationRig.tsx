import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ExamMode, ObservationRecord } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { checkMeasurement } from '@/utils/unitChecker';
import { playSfx } from '@/utils/sfx';
import { CalculationForm } from './CalculationForm';
import { MeniscusLoupe } from './MeniscusLoupe';
import { PreGateCard } from './PreGateCard';
import { TitrationSvg } from './TitrationSvg';
import { deriveBenchStage, nextSetupAction, type BenchStage } from './benchStage';
import { coachStepsFor, demoFramesFor } from './titrationCoachSteps';
import { getTitrationPreset, type TitrationPreset } from './titrationPresets';
import {
  BURETTE_CAPACITY_HUNDREDTHS,
  COLD_MAX_C,
  PIPETTE_VOLUME_ML,
  PRE_GATE_SECONDS,
  WARM_IDEAL_MAX_C,
  WARM_IDEAL_MIN_C,
  WARM_TARGET_C,
  analyseConcordance,
  apparentReadingHundredths,
  applyStickyStopcock,
  buildReadinessChecklist,
  clampBurette,
  deriveFlaskState,
  emptyPreGateChecksFor,
  formatBuretteReading,
  generateTitrationSpec,
  gradeTitrationAttempt,
  initialParallaxDeg,
  isPreGateComplete,
  isWithinOneMlBelowEndpoint,
  massPerLitreFromNormality,
  normalityFromTitre,
  pickTitrationViva,
  trialObservationValues,
  trialTitreHundredths,
  type EndpointQuality,
  type FlaskState,
  type PreGateChecks,
  type TitrationSpec,
  type TitrationVivaPrompt,
} from './engine';

/** True when a staged viva prompt restates the seeded exam truth at the token's own precision. */
export function stagedVivaLeaksTruth(prompt: TitrationVivaPrompt, spec: TitrationSpec): boolean {
  const text = prompt.question + ' ' + prompt.options.join(' ') + ' ' + prompt.explanation;
  const re = /(\d+(?:\.\d+)?)\s*(N\b|mL\b|g\/L|g L⁻¹)/g;
  for (let match = re.exec(text); match !== null; match = re.exec(text)) {
    const token = match[1];
    const unit = match[2];
    const decimals = (token.split('.')[1] ?? '').length;
    if (unit === 'N' && spec.n2True.toFixed(decimals) === token) return true;
    if (unit === 'mL' && (spec.vTrueHundredths / 100).toFixed(decimals) === token) return true;
    if ((unit === 'g/L' || unit === 'g L⁻¹') && spec.massPerLitreTrue.toFixed(decimals) === token) return true;
  }
  return false;
}

/** Frozen pick, then (Exam Test only) a deterministic cyclic skip of any prompt that leaks the seeded truth. */
export function pickStagedTitrationViva(
  seed: number,
  mode: ExamMode,
  preset: TitrationPreset,
  spec: TitrationSpec,
): TitrationVivaPrompt {
  const first = pickTitrationViva(seed, mode, preset);
  if (mode !== 'exam') return first; // Guided Practice / Watch How untouched (bank[3] worked example)
  const bank = preset.vivaBank;
  const start = Math.max(0, bank.findIndex((prompt) => prompt.id === first.id));
  for (let step = 0; step < bank.length; step += 1) {
    const candidate = bank[(start + step) % bank.length];
    if (!stagedVivaLeaksTruth(candidate, spec)) return candidate;
  }
  return first;
}

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;

interface TrackedTrial {
  recordId: string;
  trial: number;
  initialHundredths: number;
  finalHundredths: number;
  deliveredHundredths: number;
  endpointQuality: EndpointQuality;
}

interface SetupSnapshot {
  buretteFilled: boolean;
  bubbleRemoved: boolean;
  oxalicAdded: boolean;
  acidAdded: boolean;
  temperatureC: number;
}

const INITIAL_TEMPERATURE_C = 27;

/** Stage rail steps (labels only: exam-safe, zero endpoint names or targets). */
const STAGE_STEPS: ReadonlyArray<{ key: BenchStage; label: string }> = [
  { key: 'gate', label: 'Gate' },
  { key: 'setup', label: 'Setup' },
  { key: 'titrate', label: 'Titrate' },
  { key: 'calculate', label: 'Calculate' },
];

function endpointQualityFromState(state: FlaskState): EndpointQuality {
  if (state === 'pale-pink') return 'pale-pink';
  if (state === 'overshoot-magenta') return 'overshoot';
  if (state === 'muddy-brown') return 'muddy';
  return 'none';
}

function buildTitrationRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-titration', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

function TitrationRigInner({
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
  const preset = useMemo(() => getTitrationPreset(labId), [labId]);
  const coachSteps = useMemo(() => coachStepsFor(preset), [preset]);
  const demoFrames = useMemo(() => demoFramesFor(preset), [preset]);

  const spec = useMemo(() => generateTitrationSpec(seed, mode, preset), [seed, mode, preset]);
  const vivaPrompt = useMemo(
    () => pickStagedTitrationViva(seed, mode, preset, spec),
    [seed, mode, preset, spec],
  );

  const coach = useCoachEngine({
    steps: coachSteps,
    mode,
    playSound: !isExam,
  });

  /* ------------------------------ Pre-gate ------------------------------ */
  const [preGateChecks, setPreGateChecks] = useState<PreGateChecks>(() =>
    emptyPreGateChecksFor(preset),
  );
  const [preGateComplete, setPreGateComplete] = useState(false);
  const [preGateFeedback, setPreGateFeedback] = useState<Feedback>(null);
  const [preGateSeconds, setPreGateSeconds] = useState(PRE_GATE_SECONDS);

  /* ------------------------------ Bench state --------------------------- */
  const [buretteFilled, setBuretteFilled] = useState(false);
  const [bubbleRemoved, setBubbleRemoved] = useState(false);
  const [buretteHundredths, setBuretteHundredths] = useState(0);
  const [trialStartHundredths, setTrialStartHundredths] = useState(0);
  const [oxalicAdded, setOxalicAdded] = useState(false);
  const [acidAdded, setAcidAdded] = useState(false);
  const [temperatureC, setTemperatureC] = useState(INITIAL_TEMPERATURE_C);
  const [warmedIdeally, setWarmedIdeally] = useState(!preset.requiresWarmth);
  const [swirled, setSwirled] = useState(true);
  const [slowSwirlPending, setSlowSwirlPending] = useState(false);
  const [dispense, setDispense] = useState<{ kind: 'none' | 'drop' | 'stream'; nonce: number }>({
    kind: 'none',
    nonce: 0,
  });
  const [eyeAngleDeg, setEyeAngleDeg] = useState(() =>
    initialParallaxDeg(seed, imperfections.parallaxOffset),
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedTrial[]>([]);
  const [benchFeedback, setBenchFeedback] = useState<Feedback>(null);

  /* ------------------------------ Calculation --------------------------- */
  const [v1Input, setV1Input] = useState('');
  const [n2Input, setN2Input] = useState('');
  const [massInput, setMassInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    spec: TitrationSpec;
    vivaPrompt: TitrationVivaPrompt;
  } | null>(null);

  const trialCounterRef = useRef(1);
  const endpointReachedRef = useRef(false);
  const setupAnnouncedRef = useRef(false);

  /* ------------------------ Watch How (controlled) ---------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const flashTitle = preset.ui.flashTitle;
  const endpointShort = preset.ui.endpointShort;
  const endpointLower = preset.indicator.endpointLabel.toLowerCase();
  const overshootLower = preset.indicator.overshootLabel.toLowerCase();

  const effectiveBuretteFilled = isDemo ? demoFrame.buretteFilled : buretteFilled;
  const effectiveBubbleRemoved = isDemo ? demoFrame.bubbleRemoved : bubbleRemoved;
  const effectiveOxalicAdded = isDemo ? demoFrame.oxalicAdded : oxalicAdded;
  const effectiveAcidAdded = isDemo ? demoFrame.acidAdded : acidAdded;
  const effectiveTemperatureC = isDemo ? demoFrame.temperatureC : temperatureC;
  const effectiveSwirled = isDemo ? demoFrame.swirled : swirled;
  const effectiveBuretteHundredths = isDemo ? demoFrame.deliveredHundredths : clampBurette(buretteHundredths);
  const effectiveTrialStart = isDemo ? 0 : clampBurette(trialStartHundredths);

  const deliveredHundredths = isDemo
    ? demoFrame.deliveredHundredths
    : Math.max(0, effectiveBuretteHundredths - effectiveTrialStart);

  const flaskState: FlaskState = isDemo
    ? (demoFrame.flaskStateOverride ??
      deriveFlaskState(
        {
          deliveredHundredths: demoFrame.deliveredHundredths,
          vTrueHundredths: spec.vTrueHundredths,
          acidAdded: demoFrame.acidAdded,
          temperatureC: demoFrame.temperatureC,
          swirled: demoFrame.swirled,
        },
        preset,
      ))
    : deriveFlaskState(
        {
          deliveredHundredths,
          vTrueHundredths: spec.vTrueHundredths,
          acidAdded,
          temperatureC,
          swirled,
        },
        preset,
      );

  const parallaxEnabled = imperfections.parallaxOffset && !isDemo;
  const effectiveEyeAngleDeg = parallaxEnabled ? eyeAngleDeg : 0;
  const apparentHundredths = apparentReadingHundredths(
    effectiveBuretteHundredths,
    effectiveEyeAngleDeg,
    parallaxEnabled,
  );

  const dispenseKind: 'none' | 'drop' | 'stream' = isDemo
    ? clampedDemoIndex === 4
      ? 'drop'
      : 'none'
    : dispense.kind;

  // Report the Watch How frame (index, total, caption) so AutoDemoBar + CoachBar stay in sync.
  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemoIndex,
      totalSteps: demoFrames.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= demoFrames.length - 1,
    });
  }, [isDemo, clampedDemoIndex, demoFrame, demoFrames, onAutoDemoStateChange]);

  // Frame-change feedback only; bench values already come from demoStepIndex during render.
  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  // Advisory pre-gate countdown (never bricks the student at 0:00).
  useEffect(() => {
    if (isDemo || preGateComplete) return;
    const timer = window.setInterval(() => {
      setPreGateSeconds((seconds) => (seconds <= 0 ? 0 : seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDemo, preGateComplete]);

  // Clear the falling drop / stream glyph shortly after each dispense.
  useEffect(() => {
    if (dispense.kind === 'none') return;
    const currentNonce = dispense.nonce;
    const timer = window.setTimeout(() => {
      setDispense((prev) => (prev.nonce === currentNonce ? { ...prev, kind: 'none' } : prev));
    }, 380);
    return () => window.clearTimeout(timer);
  }, [dispense]);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((row) => row.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const concordance = useMemo(
    () => analyseConcordance(activeLoggedEntries.map((entry) => entry.deliveredHundredths)),
    [activeLoggedEntries],
  );

  const allTicked = isPreGateComplete(preGateChecks, preset);
  const gateLocked = isExam && !preGateComplete;

  const announceSetupIfReady = useCallback(
    (snapshot: SetupSnapshot) => {
      if (isDemo || setupAnnouncedRef.current) return;
      const warmReady = !preset.requiresWarmth
        ? true
        : snapshot.temperatureC >= WARM_IDEAL_MIN_C && snapshot.temperatureC <= WARM_IDEAL_MAX_C;
      const ready =
        snapshot.buretteFilled &&
        snapshot.bubbleRemoved &&
        snapshot.oxalicAdded &&
        snapshot.acidAdded &&
        warmReady;
      if (!ready) return;
      setupAnnouncedRef.current = true;
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      if (!isExam) coach.reportAction('setup_complete');
    },
    [isDemo, isExam, onActionEvent, onCoachEvent, coach, preset],
  );

  const announceEndpointOnce = useCallback(() => {
    if (endpointReachedRef.current) return;
    endpointReachedRef.current = true;
    onActionEvent('endpoint_reached');
    onCoachEvent('endpoint_reached');
    if (!isExam && !isDemo) coach.reportAction('endpoint_reached');
  }, [isExam, isDemo, onActionEvent, onCoachEvent, coach]);

  /* ------------------------------ Handlers ------------------------------ */

  const handleChecksChange = (next: PreGateChecks) => {
    if (isDemo || preGateComplete) return;
    setPreGateChecks(next);
    setPreGateFeedback(null);
  };

  const handleStartTitration = () => {
    if (isDemo || preGateComplete) return;
    if (!isPreGateComplete(preGateChecks, preset)) {
      playSfx('alla-thud');
      setPreGateFeedback({ tone: 'bad', text: 'Tick all four confirmations before starting.' });
      if (!isExam) coach.reportMistake('gate_incomplete');
      return;
    }
    setPreGateComplete(true);
    setPreGateFeedback({
      tone: 'ok',
      text: 'Gate cleared — 3 verified gate marks banked. Burette controls are unlocked.',
    });
    playSfx('ding-sparkle');
    onActionEvent('principle_confirmed');
    onCoachEvent('principle_confirmed');
    if (!isExam) coach.reportAction('principle_confirmed');
  };

  const handleFillAndZero = () => {
    if (isDemo) return;
    setBuretteFilled(true);
    setBubbleRemoved(true);
    setBuretteHundredths(0);
    setTrialStartHundredths(0);
    setOxalicAdded(false);
    setAcidAdded(false);
    setTemperatureC(INITIAL_TEMPERATURE_C);
    setWarmedIdeally(!preset.requiresWarmth);
    setSwirled(true);
    setSlowSwirlPending(false);
    setDispense({ kind: 'none', nonce: 0 });
    endpointReachedRef.current = false;
    setBenchFeedback(
      isExam
        ? null
        : { tone: 'ok', text: 'Burette rinsed, filled, air bubble removed and zeroed at 0.00 mL.' },
    );
    playSfx('water-plop');
    announceSetupIfReady({
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: false,
      acidAdded: false,
      temperatureC: INITIAL_TEMPERATURE_C,
    });
  };

  const handlePipetteOxalic = () => {
    if (isDemo) return;
    setOxalicAdded(true);
    setSwirled(true);
    setSlowSwirlPending(false);
    setBenchFeedback(
      isExam ? null : { tone: 'ok', text: preset.ui.pipetteFeedback },
    );
    playSfx('water-plop');
    announceSetupIfReady({
      buretteFilled,
      bubbleRemoved,
      oxalicAdded: true,
      acidAdded,
      temperatureC,
    });
  };

  const handleAddAcid = () => {
    if (isDemo) return;
    setAcidAdded(true);
    setBenchFeedback(
      isExam ? null : { tone: 'ok', text: preset.ui.mediumFeedback },
    );
    playSfx('water-plop');
    announceSetupIfReady({
      buretteFilled,
      bubbleRemoved,
      oxalicAdded,
      acidAdded: true,
      temperatureC,
    });
  };

  const handleWarmFlask = () => {
    if (isDemo || !preset.requiresWarmth) return;
    const nextTemp = WARM_TARGET_C;
    setTemperatureC(nextTemp);
    const idealNow = oxalicAdded && acidAdded;
    if (idealNow) setWarmedIdeally(true);
    setBenchFeedback(
      isExam
        ? null
        : idealNow
          ? { tone: 'ok', text: 'Flask warmed to 60-70 C — hot to touch, not boiling.' }
          : { tone: 'bad', text: 'Add 20 mL oxalic acid and ~10 mL dilute H2SO4 before warming.' },
    );
    playSfx('sizzle-warn');
    if (!isExam && !idealNow) {
      coach.reportMistake(
        !acidAdded ? 'forgot_acid' : undefined,
        'Pipette oxalic acid and add dilute H2SO4 before warming the flask.',
      );
    }
    announceSetupIfReady({
      buretteFilled,
      bubbleRemoved,
      oxalicAdded,
      acidAdded,
      temperatureC: nextTemp,
    });
  };

  const handleSwirl = () => {
    if (isDemo) return;
    if (!oxalicAdded) {
      playSfx('alla-thud');
      if (!isExam) {
        setBenchFeedback({ tone: 'bad', text: preset.ui.swirlEmptyFeedback });
      }
      return;
    }
    if (slowSwirlPending) {
      setSlowSwirlPending(false);
      setSwirled(true);
    } else if (imperfections.reactionDelay && temperatureC < WARM_IDEAL_MIN_C && !swirled) {
      // Real Lab Mess-Ups reactionDelay: slow equilibration, so one swirl is not enough yet.
      setSlowSwirlPending(true);
      playSfx('pop-bubble');
      if (!isExam) {
        setBenchFeedback({
          tone: 'bad',
          text: preset.ui.slowSwirlFeedback,
        });
      }
      return;
    } else {
      setSlowSwirlPending(false);
      setSwirled(true);
    }

    const nextState = deriveFlaskState(
      {
        deliveredHundredths,
        vTrueHundredths: spec.vTrueHundredths,
        acidAdded,
        temperatureC,
        swirled: true,
      },
      preset,
    );

    if (nextState === 'pale-pink') {
      playSfx('ding-sparkle');
      if (!isExam) {
        setBenchFeedback({
          tone: 'ok',
          text: preset.indicator.endpointLabel + '! That is the endpoint — log this trial.',
        });
      }
      announceEndpointOnce();
    } else {
      playSfx('pop-bubble');
      if (!isExam) {
        setBenchFeedback(
          nextState === 'colourless'
            ? {
                tone: 'ok',
                text:
                  'Swirled. The transient ' +
                  preset.ui.flashWord +
                  ' vanished — keep adding ' +
                  preset.titrant.name +
                  ' slowly.',
              }
            : nextState === 'muddy-brown'
              ? {
                  tone: 'bad',
                  text: preset.requiresWarmth
                    ? 'Muddy brown MnO2! Check dilute H2SO4 and temperature, then discard & repeat.'
                    : 'Muddy brown! Discard this trial and repeat.',
                }
              : nextState === 'overshoot-magenta'
                ? {
                    tone: 'bad',
                    text: preset.indicator.overshootLabel + ' — overshot! Discard this trial and repeat.',
                  }
                : {
                    tone: 'bad',
                    text:
                      flashTitle +
                      ' is still there — swirl until it fades or stays ' +
                      endpointShort +
                      '.',
                  },
        );
      }
    }
  };

  const handleDispense = (stepHundredths: number) => {
    if (isDemo) return;
    if (gateLocked) {
      playSfx('alla-thud');
      if (!isExam) {
        setBenchFeedback({ tone: 'bad', text: 'Clear the 5-minute Principle & Procedure gate first.' });
        coach.reportMistake('gate_incomplete');
      }
      return;
    }
    if (!buretteFilled || !bubbleRemoved) {
      playSfx('alla-thud');
      if (!isExam) {
        setBenchFeedback({
          tone: 'bad',
          text: 'Fill the burette, remove the air bubble and set 0.00 mL first.',
        });
      }
      return;
    }

    const deliveredBefore = Math.max(0, buretteHundredths - trialStartHundredths);
    const sticky = applyStickyStopcock(
      deliveredBefore,
      stepHundredths,
      spec.vTrueHundredths,
      seed,
      imperfections.buretteOvershoot,
    );
    if (sticky.deliveredHundredths <= deliveredBefore) {
      playSfx('alla-thud');
      if (!isExam) {
        setBenchFeedback({ tone: 'bad', text: 'Burette is empty — refill and zero before continuing.' });
      }
      return;
    }

    const nextBurette = clampBurette(trialStartHundredths + sticky.deliveredHundredths);
    const nextDelivered = Math.max(0, nextBurette - trialStartHundredths);
    setBuretteHundredths(nextBurette);
    setDispense((prev) => ({
      kind: stepHundredths >= 50 ? 'stream' : 'drop',
      nonce: prev.nonce + 1,
    }));
    setSwirled(false);
    setSlowSwirlPending(false);
    playSfx('water-plop');

    const nextState = deriveFlaskState(
      {
        deliveredHundredths: nextDelivered,
        vTrueHundredths: spec.vTrueHundredths,
        acidAdded,
        temperatureC,
        swirled: false,
      },
      preset,
    );

    if (nextState === 'muddy-brown') {
      playSfx('coconut-bonk');
      if (!isExam) {
        const mistakeId = !acidAdded ? 'forgot_acid' : temperatureC < COLD_MAX_C ? 'cold_flask' : 'overshot';
        coach.reportMistake(mistakeId);
        setBenchFeedback({
          tone: 'bad',
          text: !acidAdded
            ? 'Muddy brown MnO2! You ran KMnO4 without dilute H2SO4 — discard this trial and add acid.'
            : temperatureC < COLD_MAX_C
              ? 'Too cold! Below 55 C the reaction is sluggish and MnO2 forms — discard and warm the flask.'
              : 'Way past the endpoint — muddy brown MnO2. Discard this trial and repeat carefully.',
        });
      }
    } else if (nextState === 'overshoot-magenta') {
      playSfx('sizzle-warn');
      if (!isExam) {
        coach.reportMistake('overshot');
        setBenchFeedback({
          tone: 'bad',
          text:
            'Overshot to ' +
            overshootLower +
            '! The endpoint was the first ' +
            endpointLower +
            '. Discard & repeat.',
        });
      }
    } else if (!isExam) {
      setBenchFeedback(
        sticky.stickyFired
          ? { tone: 'bad', text: 'Sticky stopcock! An extra drop slipped out — swirl and watch the colour.' }
          : nextState === 'transient-pink'
            ? { tone: 'ok', text: flashTitle + ' near the endpoint — swirl the flask to check if it fades.' }
            : null,
      );
    }
  };

  const handleDiscardNextTrial = () => {
    if (isDemo) return;
    setTrialStartHundredths(buretteHundredths);
    setOxalicAdded(false);
    setAcidAdded(false);
    setTemperatureC(INITIAL_TEMPERATURE_C);
    setWarmedIdeally(!preset.requiresWarmth);
    setSwirled(true);
    setSlowSwirlPending(false);
    setDispense({ kind: 'none', nonce: 0 });
    endpointReachedRef.current = false;
    setBenchFeedback(
      isExam
        ? null
        : {
            tone: 'ok',
            text:
              'Flask discarded. Pipette fresh 20 mL ' +
              preset.ui.sentenceName +
              ' for the next trial.',
          },
    );
    playSfx('pop-bubble');
  };

  const handleLogTrial = () => {
    if (isDemo) return;
    if (deliveredHundredths <= 0) {
      playSfx('alla-thud');
      if (!isExam) {
        setBenchFeedback({
          tone: 'bad',
          text: 'Run some ' + preset.titrant.name + ' from the burette before logging a trial.',
        });
      }
      return;
    }

    const initialLogged = apparentReadingHundredths(
      trialStartHundredths,
      effectiveEyeAngleDeg,
      parallaxEnabled,
    );
    const finalLogged = apparentReadingHundredths(
      buretteHundredths,
      effectiveEyeAngleDeg,
      parallaxEnabled,
    );
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;

    const record = buildTitrationRecord(
      labId,
      trial,
      trialObservationValues(
        {
          trial,
          oxalicVolumeMl: PIPETTE_VOLUME_ML,
          initialHundredths: initialLogged,
          finalHundredths: finalLogged,
        },
        preset,
      ),
    );
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const quality = endpointQualityFromState(flaskState);
    const deliveredLogged = trialTitreHundredths(initialLogged, finalLogged);
    const nextEntries: TrackedTrial[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trial,
        initialHundredths: initialLogged,
        finalHundredths: finalLogged,
        deliveredHundredths: deliveredLogged,
        endpointQuality: quality,
      },
    ];
    setLoggedEntries(nextEntries);

    const nextConcordance = analyseConcordance(nextEntries.map((entry) => entry.deliveredHundredths));

    if (isExam) {
      playSfx('pop-bubble');
      setBenchFeedback({ tone: 'ok', text: 'Trial ' + trial + ' logged.' });
      return;
    }

    if (quality === 'pale-pink') {
      coach.reportReadings(nextConcordance.concordantHundredths.length);
      if (nextConcordance.hasTwoConcordant) {
        playSfx('ding-sparkle');
        setBenchFeedback({
          tone: 'ok',
          text:
            nextConcordance.concordantHundredths.length +
            ' concordant trial(s) — mean V1 = ' +
            formatBuretteReading(nextConcordance.meanHundredths ?? 0) +
            ' mL. Outliers are excluded from the mean.',
        });
      } else {
        playSfx('pop-bubble');
        setBenchFeedback({
          tone: 'ok',
          text:
            'Trial ' +
            trial +
            ' logged (V1 = ' +
            (deliveredLogged / 100).toFixed(2) +
            ' mL). Repeat for a second concordant trial within 0.10 mL.',
        });
      }
    } else {
      playSfx('alla-thud');
      coach.reportMistake('no_endpoint');
      setBenchFeedback({
        tone: 'bad',
        text:
          quality === 'muddy'
            ? 'Logged, but this trial went muddy brown — it cannot be concordant. Discard & repeat.'
            : quality === 'overshoot'
              ? 'Logged, but this trial overshot to ' + overshootLower + ' — repeat for a concordant pair.'
              : 'Logged, but the ' + endpointLower + ' endpoint was not reached yet — repeat this trial.',
      });
    }
  };

  const handleSubmitAttempt = () => {
    const acceptedHundredths =
      concordance.hasTwoConcordant && concordance.meanHundredths !== null
        ? concordance.meanHundredths
        : null;
    const calcHundredths = acceptedHundredths ?? spec.vTrueHundredths;
    const expectedN2 = normalityFromTitre(spec.n1, calcHundredths, spec.v2Ml);
    const expectedMass = massPerLitreFromNormality(expectedN2, preset.equivalentMass.value);

    const vivaCorrect =
      vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex;
    const vivaAnswered = vivaSelectedIndex !== null;
    const breakdown = gradeTitrationAttempt({ preGateComplete, vivaCorrect, vivaAnswered });

    const normalityOk = checkMeasurement(n2Input, {
      value: expectedN2,
      unit: 'N',
      tolerance: 0.0006,
    }).ok;
    const massOk = checkMeasurement(massInput, {
      value: expectedMass,
      unit: 'g/L',
      tolerance: 0.011,
    }).ok;

    const endpointQuality: EndpointQuality =
      activeLoggedEntries.length === 0
        ? 'none'
        : activeLoggedEntries.some((entry) => entry.endpointQuality === 'pale-pink')
          ? 'pale-pink'
          : activeLoggedEntries.some((entry) => entry.endpointQuality === 'overshoot')
            ? 'overshoot'
            : activeLoggedEntries.some((entry) => entry.endpointQuality === 'muddy')
              ? 'muddy'
              : 'none';

    const readiness = buildReadinessChecklist(
      {
        acidAdded,
        warmedIdeally,
        concordantCount: concordance.concordantHundredths.length,
        normalityOk,
        massOk,
        endpointQuality,
      },
      preset,
    );

    const notes: string[] = ['practice-readiness-items:' + readiness.filter((item) => item.passed).length + '/' + readiness.length];
    if (!concordance.hasTwoConcordant) notes.push('no-concordant-pair');

    setSubmittedResult({ breakdown, spec, vivaPrompt });
    onSubmitAttempt({
      breakdown,
      imperfectionsOn:
        imperfections.buretteOvershoot ||
        imperfections.parallaxOffset ||
        imperfections.reactionDelay,
      notes,
      meta: {
        n1: spec.n1.toFixed(2),
        vTrue: formatBuretteReading(spec.vTrueHundredths),
        n2True: spec.n2True.toFixed(4),
        massPerLitreTrue: spec.massPerLitreTrue.toFixed(2),
        concordantTrials: concordance.concordantHundredths.length,
        loggedTrials: activeLoggedEntries.length,
        endpointQuality,
      },
    });
    playSfx('ding-sparkle');
  };

  const coachTargetId = coach.view.targetId ?? null;
  const highlightTarget: 'burette' | 'flask' | null = isExam || isDemo
    ? null
    : coachTargetId === 'titration-setup'
      ? 'burette'
      : coachTargetId === 'titration-controls' || coachTargetId === 'titration-log-btn'
        ? 'flask'
        : null;

  /* --------------------------- Shared bench view ------------------------- */
  const svgBlock = (
    <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
      <TitrationSvg
        buretteReadingHundredths={effectiveBuretteHundredths}
        buretteFilled={effectiveBuretteFilled}
        bubbleRemoved={effectiveBubbleRemoved}
        dispenseKind={dispenseKind}
        oxalicAdded={effectiveOxalicAdded}
        acidAdded={effectiveAcidAdded}
        temperatureC={effectiveTemperatureC}
        flaskState={flaskState}
        swirled={effectiveSwirled}
        examMode={isExam}
        highlightTarget={highlightTarget}
        preset={preset}
        className={isDemo ? 'pointer-events-none select-none' : undefined}
      />
    </div>
  );

  const loupeBlock = (
    <MeniscusLoupe
      trueReadingHundredths={effectiveBuretteHundredths}
      apparentReadingHundredths={apparentHundredths}
      eyeAngleDeg={effectiveEyeAngleDeg}
      parallaxEnabled={parallaxEnabled}
      examMode={isExam}
      disabled={isDemo}
      preset={preset}
      onEyeAngleChange={(deg) => {
        if (isDemo) return;
        setEyeAngleDeg(deg);
        playSfx('tactile-clack');
      }}
      className="flex w-full flex-col items-center"
    />
  );

  const trialPanel = (
    <section
      id="titration-trial-panel"
      aria-label="Logged trials and concordance"
      className="comic-card-soft flex flex-col gap-2 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-ink">Logged Trials</h3>
        {!isExam ? (
          <Badge tone={concordance.hasTwoConcordant ? 'ok' : 'neutral'} mono>
            {concordance.concordantHundredths.length} concordant
            {concordance.outlierHundredths.length > 0
              ? ' · ' + concordance.outlierHundredths.length + ' outlier'
              : ''}
          </Badge>
        ) : (
          <Badge tone="neutral" mono>
            {activeLoggedEntries.length} logged
          </Badge>
        )}
      </div>
      {activeLoggedEntries.length === 0 ? (
        <p className="text-xs font-semibold text-ink-2">
          {isExam
            ? 'No trials logged yet. Run the titrant to the endpoint, then press Log Trial.'
            : 'No trials logged yet. Reach the ' + endpointLower + ' endpoint, then press Log Trial.'}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {activeLoggedEntries.map((entry) => {
            const isOutlier = concordance.outlierHundredths.includes(entry.deliveredHundredths);
            return (
              <li
                key={entry.recordId}
                className={
                  'mono-num rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ' +
                  (concordance.concordantHundredths.includes(entry.deliveredHundredths)
                    ? 'border-rim bg-card text-ink'
                    : isOutlier && !isExam
                      ? 'border-rim bg-accent-soft text-accent-text'
                      : 'border-line bg-card text-ink')
                }
              >
                Trial {entry.trial}: {formatBuretteReading(entry.initialHundredths)} →{' '}
                {formatBuretteReading(entry.finalHundredths)} (V1 {(entry.deliveredHundredths / 100).toFixed(2)} mL)
              </li>
            );
          })}
        </ul>
      )}
      {!isExam && concordance.hasTwoConcordant && concordance.meanHundredths !== null ? (
        <p className="mono-num text-xs font-bold text-ink">
          Accepted mean V1: {(concordance.meanHundredths / 100).toFixed(2)} mL (largest concordant cluster within 0.10 mL; outliers excluded).
        </p>
      ) : null}
    </section>
  );

  /* ------------------------------- Watch How ----------------------------- */
  if (isDemo) {
    return (
      <div className="flex flex-col gap-4" data-titration-apparatus="true" data-demo-mode="true">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          {svgBlock}
          <div className="flex justify-center">{loupeBlock}</div>
        </div>
        {trialPanel}
        {demoFrame.showResult ? (
          <section
            aria-label="Worked calculation"
            className="comic-card-soft flex flex-col gap-2 p-4"
            data-demo-result="true"
          >
            <h3 className="font-display text-base font-bold text-ink">Worked Calculation</h3>
            <p className="mono-num text-xs font-bold text-ink">
              N1 = {spec.n1.toFixed(2)} N, V1 = {formatBuretteReading(spec.vTrueHundredths)} mL, V2 ={' '}
              {spec.v2Ml.toFixed(1)} mL → N2 = ({spec.n1.toFixed(2)} x{' '}
              {formatBuretteReading(spec.vTrueHundredths)}) / {spec.v2Ml.toFixed(1)} ={' '}
              {spec.n2True.toFixed(2)} N
            </p>
            <p className="mono-num text-xs font-bold text-ink">
              Mass per litre = N2 x {spec.equivalentWeight} = {spec.n2True.toFixed(2)} x{' '}
              {spec.equivalentWeight} = {spec.massPerLitreTrue.toFixed(2)} g/L
            </p>
          </section>
        ) : null}
      </div>
    );
  }

  /* ------------------------------ Live bench ----------------------------- */
  const readOnly = isDemo;

  const warmOk =
    !preset.requiresWarmth ||
    (temperatureC >= WARM_IDEAL_MIN_C && temperatureC <= WARM_IDEAL_MAX_C);
  const benchStage = deriveBenchStage({
    preGateComplete,
    buretteFilled,
    bubbleRemoved,
    titrandAdded: oxalicAdded,
    mediumAdded: acidAdded,
    warmOk,
    concordantCount: concordance.concordantHundredths.length,
  });
  const stageIndex = STAGE_STEPS.findIndex((step) => step.key === benchStage);

  const nextSetupKey = nextSetupAction({
    buretteFilled,
    bubbleRemoved,
    titrandAdded: oxalicAdded,
    mediumAdded: acidAdded,
    warmOk,
    requiresWarmth: preset.requiresWarmth,
  });
  const setupStepDefs = [
    {
      key: 'fill',
      id: 'titration-fill-burette',
      label: 'Fill & Zero Burette (Remove Bubble)',
      done: buretteFilled && bubbleRemoved,
    },
    {
      key: 'pipette',
      id: 'titration-pipette-oxalic',
      label: preset.titrand.pipetteButtonLabel,
      done: oxalicAdded,
    },
    {
      key: 'medium',
      id: 'titration-add-acid',
      label: preset.requiresWarmth
        ? 'Add 10 mL dil. H2SO4'
        : (preset.indicator.dropsButtonLabel ?? 'Add Indicator'),
      done: acidAdded,
    },
    ...(preset.requiresWarmth
      ? [
          {
            key: 'warm',
            id: 'titration-warm-flask',
            label: 'Warm Flask (60-70 °C)',
            done: warmOk,
          },
        ]
      : []),
  ];
  const nextSetupStep = setupStepDefs.find((step) => step.key === nextSetupKey) ?? null;
  const otherSetupSteps = setupStepDefs.filter((step) => !step.done && step.key !== nextSetupKey);
  const runSetupStep = (key: string) => {
    if (key === 'fill') handleFillAndZero();
    else if (key === 'pipette') handlePipetteOxalic();
    else if (key === 'medium') handleAddAcid();
    else if (key === 'warm') handleWarmFlask();
  };

  // Guided-only near-endpoint cue: derived from the secret true titre, so NEVER rendered in Exam Test.
  const nearEndpoint =
    !isExam && isWithinOneMlBelowEndpoint(deliveredHundredths, spec.vTrueHundredths);
  const streamVariant = nearEndpoint ? 'secondary' : 'primary';
  const dropVariant = !isExam && !nearEndpoint ? 'secondary' : 'mango';
  const refillEmphasis =
    effectiveBuretteHundredths >= BURETTE_CAPACITY_HUNDREDTHS - 200 ||
    (benchFeedback?.text.startsWith('Burette is empty') ?? false);

  const feedbackPill = benchFeedback ? (
    <p
      role="status"
      aria-live="polite"
      className={
        'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
        (benchFeedback.tone === 'ok' ? 'bg-palm text-[#1A1412]' : 'bg-accent-soft text-accent-text')
      }
    >
      <span>{benchFeedback.text}</span>
    </p>
  ) : null;

  // Stage rail + merged coach guidance line (coach stays guided-only; Exam Test sees the rail only).
  const stageRail = (
    <section
      aria-label="Bench stages"
      className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {STAGE_STEPS.map((step, index) => {
          const done = index < stageIndex;
          const current = index === stageIndex;
          return (
            <li key={step.key}>
              <span
                aria-current={current ? 'step' : undefined}
                className={
                  'inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 font-display text-xs font-semibold leading-5 ' +
                  (current
                    ? 'border-rim bg-mango text-[#1A1412]'
                    : done
                      ? 'border-rim bg-palm text-[#1A1412]'
                      : 'border-line bg-card text-ink-2')
                }
              >
                <span className="mono-num font-bold" aria-hidden="true">
                  {done ? '✓' : index + 1}
                </span>
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
      {!isExam ? (
        <div className="mt-2.5 flex flex-col gap-2 border-t-2 border-line pt-2.5">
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
          <p className="text-sm font-bold leading-relaxed text-ink">
            <PunchText text={coach.view.text} />
          </p>
        </div>
      ) : null}
    </section>
  );

  // One unified status strip: examiner standard + V2 + flask state + reading & meniscus direction.
  const statusStrip = (
    <div
      aria-label="Bench status"
      className="flex flex-wrap items-center gap-1.5 rounded-btn border-2 border-rim bg-elevated px-3 py-2 shadow-[0_2px_0_var(--shadow-ink)]"
    >
      <Badge tone="accent" mono>
        Examiner standard {preset.titrant.name}: {spec.n1.toFixed(2)} N
      </Badge>
      <Badge tone="neutral" mono>
        {preset.titrand.flaskLabel} V2 = {PIPETTE_VOLUME_ML.toFixed(1)} mL
      </Badge>
      {!isExam ? (
        <>
          <Badge tone="outline" mono>
            Flask: {preset.flaskLabels[flaskState]}
          </Badge>
          <span className="mono-num text-xs font-bold text-ink-2">
            Reading {formatBuretteReading(effectiveBuretteHundredths)} mL ·{' '}
            {preset.titrant.meniscusRead === 'upper' ? 'UPPER' : 'LOWER'} meniscus
          </span>
        </>
      ) : null}
    </div>
  );

  const setupSection = (
    <section
      id="titration-setup"
      aria-label="Bench setup controls"
      className={
        'comic-card-soft flex flex-col gap-2.5 p-3.5 ' +
        (coachTargetId === 'titration-setup' && !isExam ? 'ring-4 ring-mango' : '')
      }
    >
      <h3 className="font-display text-sm font-bold text-ink">Bench Setup</h3>
      {nextSetupStep ? (
        <div className="flex flex-col gap-2">
          {!isExam ? (
            <p className="text-sm font-bold leading-snug text-ink">
              Next: <span className="text-accent-text">{nextSetupStep.label}</span> — apparatus-ile
              keezhe button adikku.
            </p>
          ) : null}
          <Button
            id={nextSetupStep.id}
            variant="primary"
            size="lg"
            sfx={false}
            disabled={readOnly}
            onClick={() => runSetupStep(nextSetupStep.key)}
            className="w-full sm:w-auto"
          >
            {nextSetupStep.label}
          </Button>
        </div>
      ) : null}
      {otherSetupSteps.length > 0 ? (
        <div className="flex flex-col gap-1.5 border-t-2 border-line pt-2.5">
          <span className="micro-label">Other setup steps</span>
          <div className="flex flex-wrap gap-2">
            {otherSetupSteps.map((step) => (
              <Button
                key={step.key}
                id={step.id}
                variant="secondary"
                size="sm"
                sfx={false}
                disabled={readOnly}
                onClick={() => runSetupStep(step.key)}
              >
                {step.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      <ul className="flex flex-wrap gap-1.5" aria-label="Setup checklist">
        {[
          { label: 'Burette filled & zeroed', done: buretteFilled && bubbleRemoved },
          { label: PIPETTE_VOLUME_ML + ' mL ' + preset.ui.sentenceName, done: oxalicAdded },
          {
            label: preset.requiresWarmth ? '~10 mL dil. H2SO4' : preset.ui.indicatorChecklist,
            done: acidAdded,
          },
          ...(preset.requiresWarmth
            ? [
                {
                  label: 'Warm 60-70 °C',
                  done: warmOk,
                },
              ]
            : []),
        ].map((item) => (
          <li
            key={item.label}
            className={
              'mono-num rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ' +
              (item.done ? 'border-rim bg-palm text-[#1A1412]' : 'border-line bg-card text-ink-2')
            }
          >
            {item.done ? '✓ ' : '○ '}
            {item.label}
          </li>
        ))}
      </ul>
      {feedbackPill}
    </section>
  );

  const stopcockPad = (
    <section
      id="titration-controls"
      aria-label="Titration controls"
      className={
        'comic-card-soft flex flex-col gap-2.5 p-3.5 ' +
        (coachTargetId === 'titration-controls' && !isExam ? 'ring-4 ring-mango' : '')
      }
    >
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-sm font-bold text-ink">
          Stopcock — Run {preset.titrant.name}
        </h3>
        {!isExam ? (
          <p className="text-xs font-semibold leading-snug text-ink-2">
            {preset.titrant.name} pathukke ozhukku, idaykku swirl — {preset.ui.flashWord} flash
            vannal drop-ilekku maaru.
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="micro-label w-full sm:w-auto">Stream</span>
        <Button
          id="titration-stream-half"
          variant={streamVariant}
          size="md"
          sfx={false}
          disabled={readOnly || gateLocked}
          onClick={() => handleDispense(50)}
        >
          +0.5 mL
        </Button>
        <Button
          id="titration-stream-full"
          variant={streamVariant}
          size="md"
          sfx={false}
          disabled={readOnly || gateLocked}
          onClick={() => handleDispense(100)}
        >
          +1.0 mL
        </Button>
      </div>

      <div className="flex flex-col gap-1.5 border-t-2 border-line pt-2.5">
        {nearEndpoint ? (
          <p className="text-xs font-bold text-accent-text">
            Endpoint is close — swirl and go dropwise.
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <span className="micro-label w-full sm:w-auto">Drop</span>
          <Button
            id="titration-drop-fine"
            variant={dropVariant}
            size="md"
            sfx={false}
            disabled={readOnly || gateLocked}
            onClick={() => handleDispense(5)}
          >
            +0.05 mL
          </Button>
          <Button
            id="titration-drop-standard"
            variant={dropVariant}
            size="md"
            sfx={false}
            disabled={readOnly || gateLocked}
            onClick={() => handleDispense(10)}
          >
            +0.10 mL
          </Button>
        </div>
      </div>

      <Button
        id="titration-swirl"
        variant="secondary"
        size="md"
        sfx={false}
        disabled={readOnly}
        onClick={handleSwirl}
        className="w-full"
      >
        Swirl Flask
      </Button>

      <div className="flex flex-wrap items-center gap-2 border-t-2 border-line pt-2.5">
        <Button
          id="titration-log-btn"
          variant="secondary"
          size="md"
          sfx={false}
          disabled={readOnly}
          onClick={handleLogTrial}
        >
          Log Trial (IBR / FBR / V1)
        </Button>
        <Button
          id="titration-discard-btn"
          variant="outline"
          size="md"
          sfx={false}
          disabled={readOnly}
          onClick={handleDiscardNextTrial}
        >
          Discard &amp; Next Trial
        </Button>
      </div>

      {feedbackPill}

      {/* Collapsed setup strip: same Fill & Zero handler (full bench reset shared with the Fill id). */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-line pt-2.5">
        <span className="text-xs font-bold text-ink-2">Setup complete</span>
        <Button
          id="titration-fill-burette"
          variant={refillEmphasis ? 'mango' : 'secondary'}
          size="sm"
          sfx={false}
          disabled={readOnly}
          onClick={handleFillAndZero}
        >
          Burette empty? Fill &amp; Zero (fresh setup)
        </Button>
      </div>
    </section>
  );

  const calculationBlock = (
    <CalculationForm
      examMode={isExam}
      concordance={concordance}
      spec={spec}
      preset={preset}
      v1Input={v1Input}
      onV1InputChange={setV1Input}
      n2Input={n2Input}
      onN2InputChange={setN2Input}
      massInput={massInput}
      onMassInputChange={setMassInput}
      readiness={buildReadinessChecklist(
        {
          acidAdded,
          warmedIdeally,
          concordantCount: concordance.concordantHundredths.length,
          normalityOk: checkMeasurement(n2Input, {
            value: normalityFromTitre(
              spec.n1,
              concordance.hasTwoConcordant && concordance.meanHundredths !== null
                ? concordance.meanHundredths
                : spec.vTrueHundredths,
              spec.v2Ml,
            ),
            unit: 'N',
            tolerance: 0.0006,
          }).ok,
          massOk: checkMeasurement(massInput, {
            value: massPerLitreFromNormality(
              normalityFromTitre(
                spec.n1,
                concordance.hasTwoConcordant && concordance.meanHundredths !== null
                  ? concordance.meanHundredths
                  : spec.vTrueHundredths,
                spec.v2Ml,
              ),
              preset.equivalentMass.value,
            ),
            unit: 'g/L',
            tolerance: 0.011,
          }).ok,
          endpointQuality:
            activeLoggedEntries.length === 0
              ? 'none'
              : activeLoggedEntries.some((entry) => entry.endpointQuality === 'pale-pink')
                ? 'pale-pink'
                : activeLoggedEntries.some((entry) => entry.endpointQuality === 'overshoot')
                  ? 'overshoot'
                  : activeLoggedEntries.some((entry) => entry.endpointQuality === 'muddy')
                    ? 'muddy'
                    : 'none',
        },
        preset,
      )}
      vivaPrompt={vivaPrompt}
      vivaSelectedIndex={vivaSelectedIndex}
      onVivaSelect={setVivaSelectedIndex}
      submitted={submittedResult !== null}
      onSubmit={handleSubmitAttempt}
      highlightSubmit={!isExam && concordance.hasTwoConcordant}
      autoOpen={benchStage === 'calculate'}
    />
  );

  // Post-submit true answer reveal (strictly hidden until Submit Attempt!)
  const submittedReveal = submittedResult ? (
    <section
      aria-label="Reference values and viva explanation"
      className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <h3 className="font-display text-base font-bold text-ink">
        Reference Values &amp; Viva Explanation
      </h3>
      <p className="mt-1 text-xs font-semibold text-ink-2">
        Standard {preset.titrant.name} N1 ={' '}
        <strong className="mono-num text-ink">{submittedResult.spec.n1.toFixed(2)} N</strong>
        {' · '}
        True endpoint V1 ={' '}
        <strong className="mono-num text-ink">
          {formatBuretteReading(submittedResult.spec.vTrueHundredths)} mL
        </strong>
        {' · '}
        {preset.titrand.flaskLabel} N2 ={' '}
        <strong className="mono-num text-ink">{submittedResult.spec.n2True.toFixed(4)} N</strong>
        {' · '}
        Mass per litre ={' '}
        <strong className="mono-num text-ink">
          {submittedResult.spec.massPerLitreTrue.toFixed(2)} g/L
        </strong>
      </p>
      <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
        <strong className="text-ink">Viva:</strong> {submittedResult.vivaPrompt.explanation}
      </p>
    </section>
  ) : null;

  const preGateProps = {
    checks: preGateChecks,
    onChecksChange: handleChecksChange,
    allTicked,
    complete: preGateComplete,
    locked: gateLocked,
    examMode: isExam,
    timeRemainingSeconds: preGateSeconds,
    feedback: preGateFeedback,
    items: preset.preGateItems,
    titrantName: preset.titrant.name,
    disabled: readOnly,
    onStart: handleStartTitration,
  };

  return (
    <div
      className="flex flex-col gap-4"
      data-titration-apparatus="true"
      data-bench-stage={benchStage}
    >
      {stageRail}

      {benchStage === 'gate' ? (
        <>
          {/* Gate stage hero: the 5-minute Principle & Procedure gate; apparatus stays as context. */}
          <PreGateCard {...preGateProps} />
          {svgBlock}
        </>
      ) : (
        <>
          {/* Compact "gate cleared" marker keeps the pre-gate unlock status visible. */}
          <PreGateCard {...preGateProps} collapsed />

          {benchStage === 'calculate' ? (
            <>
              {calculationBlock}
              {submittedReveal}
            </>
          ) : null}

          {/* Main 2D SVG Titration bench + meniscus loupe (loupe hidden on the Gate stage) */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            {svgBlock}
            <div className="flex justify-center">{loupeBlock}</div>
          </div>

          {statusStrip}

          {benchStage === 'setup' ? (
            setupSection
          ) : (
            <>
              {stopcockPad}
              {trialPanel}
              {benchStage === 'titrate' ? (
                <>
                  {calculationBlock}
                  {submittedReveal}
                </>
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export default function TitrationRig(props: ApparatusContract) {
  return (
    <TitrationRigInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}
