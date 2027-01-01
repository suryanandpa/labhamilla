/**
 * Lab Table — che-02 acidimetry / che-03 alkalimetry on the shared tabletop kernel (MIT License).
 *
 * The bench state is a pure derivation of (initial state, titration event log) through
 * the bridge's replayable reducer, so student play and Watch How share one single code
 * path. Stopcock steps, meniscus readings and trial logging flow through the frozen
 * titration engine via the bridge; rows land in the shell Observations table; grading
 * runs the frozen rubric.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { LabTableScene } from '@/apparatus/shared/lab-table/scene/LabTableScene';
import { lastTableBeat, pickLabTableQuip, type TableBeatRef } from '@/apparatus/shared/lab-table/eventLog';
import { beatFor, type TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import type { ReactionOutcome } from '@/apparatus/shared/lab-table/reactionTables';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { TitrationGateCard, TitrationTablePanel } from './TitrationTablePanel';
import { TITRATION_TABLE_QUIPS } from './titrationTableCoachSteps';
import {
  PRE_GATE_SECONDS,
  appendTitrationEvent,
  buildTitrationTableMeta,
  buildTitrationTableReveal,
  checkTitrationCalcField,
  createInitialTitrationState,
  deriveTitrationConcordance,
  deriveTitrationFlaskState,
  deriveTitrationStage,
  deriveTitrationTableAttempt,
  deriveTitrationTableReadiness,
  deliveredHundredthsOf,
  emptyPreGateChecksFor,
  getTitrationTableWiring,
  isPreGateComplete,
  isSetupComplete,
  isTitrationNearEndpoint,
  replayTitrationEvents,
  resolveTitrationActivation,
  runTitrationAction,
  titrationSetupFlags,
  titrationTableObjectSet,
  titrationTableObservationValues,
  type PreGateChecks,
  type ReadinessItem,
  type TitrationCalcField,
  type TitrationTableActionKind,
  type TitrationTableLog,
  type TitrationTableReveal,
} from './titrationTableLab';

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;
type FieldHints = Partial<Record<TitrationCalcField, { ok: boolean; hint: string }>>;

function TitrationLabTableInner(props: ApparatusContract) {
  const {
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
  } = props;

  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';
  const wiring = useMemo(() => getTitrationTableWiring(labId), [labId]);
  const preset = wiring.preset;
  const demoFrames = wiring.demoFrames;

  const spec = useMemo(() => wiring.generateSpec(seed, mode), [wiring, seed, mode]);
  const vivaPrompt = useMemo(() => wiring.pickViva(seed, mode, spec), [wiring, seed, mode, spec]);
  const initial = useMemo(() => createInitialTitrationState(preset), [preset]);

  const coach = useCoachEngine({ steps: wiring.coachSteps, mode, playSound: !isExam });

  /* ------------------------------ Bench state --------------------------- */
  const [log, setLog] = useState<TitrationTableLog>([]);
  const [carryId, setCarryId] = useState<string | null>(null);
  const [gateChecks, setGateChecks] = useState<PreGateChecks>(() => emptyPreGateChecksFor(preset));
  const [gateSeconds, setGateSeconds] = useState(PRE_GATE_SECONDS);
  const [gateFeedback, setGateFeedback] = useState<Feedback>(null);
  const [quip, setQuip] = useState<{ text: string; nonce: number } | null>(null);
  const [noopCaption, setNoopCaption] = useState<string | null>(null);

  /* ------------------------------ Calculation --------------------------- */
  const [v1Input, setV1Input] = useState('');
  const [n2Input, setN2Input] = useState('');
  const [massInput, setMassInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [calcManualOpen, setCalcManualOpen] = useState(false);
  const [fieldHints, setFieldHints] = useState<FieldHints>({});
  const [trialRecordIds, setTrialRecordIds] = useState<Readonly<Record<number, string>>>({});
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly ReadinessItem[];
    reveal: TitrationTableReveal;
  } | null>(null);

  const quipNonceRef = useRef(0);
  const setupAnnouncedRef = useRef(false);

  /* ------------------------ Watch How (controlled) ---------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const activeLog: TitrationTableLog = isDemo ? demoFrame.events : log;
  const activeState = useMemo(
    () => replayTitrationEvents(initial, activeLog, spec, preset),
    [initial, activeLog, spec, preset],
  );

  const gateCleared = activeState.gateCleared;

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

  // Advisory pre-gate countdown (display only; never bricks the student at 0:00).
  useEffect(() => {
    if (isDemo || gateCleared) return;
    const timer = window.setInterval(() => {
      setGateSeconds((seconds) => (seconds <= 0 ? 0 : seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDemo, gateCleared]);

  /* --------------------------- Derived bench ---------------------------- */
  const activeTrials = useMemo(() => {
    if (isDemo) return activeState.trials;
    const liveIds = new Set(sessionReadings.map((row) => row.id));
    return activeState.trials.filter((trial) => {
      const recordId = trialRecordIds[trial.trial];
      return recordId === undefined || liveIds.has(recordId);
    });
  }, [activeState, isDemo, sessionReadings, trialRecordIds]);

  const concordance = useMemo(() => deriveTitrationConcordance(activeTrials), [activeTrials]);
  const flaskState = useMemo(
    () => deriveTitrationFlaskState(activeState, spec, preset),
    [activeState, spec, preset],
  );
  const objectSet = useMemo(
    () => titrationTableObjectSet(activeState, preset, spec),
    [activeState, preset, spec],
  );
  const stageCurrent = useMemo(
    () => deriveTitrationStage(activeState, spec, preset),
    [activeState, spec, preset],
  );
  const beatRef = useMemo<TableBeatRef | null>(() => lastTableBeat(activeLog), [activeLog]);

  /** The last logged beat re-run deterministically to derive its captions + mistake id. */
  const lastResult = useMemo(() => {
    if (activeLog.length === 0) return null;
    const last = activeLog[activeLog.length - 1];
    const before = replayTitrationEvents(initial, activeLog.slice(0, activeLog.length - 1), spec, preset);
    return runTitrationAction(
      before,
      last.action,
      last.actorId,
      last.targetId,
      last.stepHundredths ?? null,
      spec,
      preset,
    );
  }, [activeLog, initial, spec, preset]);

  const caption = noopCaption ?? (lastResult ? (isExam ? lastResult.examCaption : lastResult.guidedCaption) : null);
  const colourVisible = !isExam && flaskState !== 'colourless';
  const outcome: ReactionOutcome | null = caption
    ? {
        kind: colourVisible ? 'colour-change' : 'none',
        caption,
        glyph: colourVisible
          ? { shape: 'swatch', tintHex: preset.flaskFills[flaskState] }
          : { shape: 'clear', tintHex: preset.flaskFills.colourless },
      }
    : null;

  const nearEndpoint = !isExam && isTitrationNearEndpoint(deliveredHundredthsOf(activeState), spec);
  const calcOpen = stageCurrent === 'calculate' || calcManualOpen;
  const acceptedHundredths =
    concordance.hasTwoConcordant && concordance.meanHundredths !== null
      ? concordance.meanHundredths
      : null;

  const attemptInput = useMemo(
    () => ({
      state: activeState,
      spec,
      preset,
      v1Input,
      n2Input,
      massInput,
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
      activeTrials,
    }),
    [activeState, spec, preset, v1Input, n2Input, massInput, vivaSelectedIndex, vivaPrompt, activeTrials],
  );
  const liveReadiness = useMemo(() => deriveTitrationTableReadiness(attemptInput), [attemptInput]);

  /* ------------------------------ Handlers ------------------------------ */

  const runAction = useCallback(
    (action: TitrationTableActionKind, actorId: string, targetId: string | null, step?: number) => {
      if (isDemo || submittedResult) return;
      const result = runTitrationAction(activeState, action, actorId, targetId, step ?? null, spec, preset);
      if (!result.event) {
        playSfx('alla-thud');
        setNoopCaption(result.guidedCaption);
        return;
      }
      const nextLog = appendTitrationEvent(log, result.event);
      setLog(nextLog);
      setNoopCaption(null);
      playSfx(action === 'start-gate' ? 'ding-sparkle' : beatFor(result.verb).sfx);
      const nextQuip = pickLabTableQuip(TITRATION_TABLE_QUIPS[result.verb], nextLog, result.verb);
      if (nextQuip) {
        quipNonceRef.current += 1;
        setQuip({ text: nextQuip, nonce: quipNonceRef.current });
      }
      for (const milestone of result.milestones) {
        onActionEvent(milestone);
        onCoachEvent(milestone);
        if (!isExam) coach.reportAction(milestone);
      }
      if (result.mistakeId && !isExam) coach.reportMistake(result.mistakeId);
      if (action === 'log-trial') {
        const trialRecord = result.state.trials[result.state.trials.length - 1];
        if (trialRecord) {
          const timestamp = Date.now();
          const recordId = createObservationId(labId + '-titration', trialRecord.trial, timestamp);
          setTrialRecordIds((prev) => ({ ...prev, [trialRecord.trial]: recordId }));
          const record: ObservationRecord = {
            id: recordId,
            labId,
            timestamp,
            values: titrationTableObservationValues(trialRecord, preset),
          };
          onRecordReading(record);
          if (!isExam) {
            const nextConcordance = deriveTitrationConcordance(result.state.trials);
            if (trialRecord.endpointQuality === 'pale-pink') {
              coach.reportReadings(nextConcordance.concordantHundredths.length);
            }
          }
        }
      }
      if (
        !setupAnnouncedRef.current &&
        isSetupComplete(titrationSetupFlags(result.state, preset))
      ) {
        setupAnnouncedRef.current = true;
        onActionEvent('setup_complete');
        onCoachEvent('setup_complete');
        if (!isExam) coach.reportAction('setup_complete');
      }
    },
    [
      activeState,
      coach,
      isDemo,
      isExam,
      labId,
      log,
      onActionEvent,
      onCoachEvent,
      onRecordReading,
      preset,
      spec,
      submittedResult,
    ],
  );

  const handleActivate = useCallback(
    (objectId: string) => {
      if (isDemo || submittedResult) return;
      const activation = resolveTitrationActivation(carryId, objectId, activeState, preset);
      if (activation.kind === 'pick') {
        setCarryId(activation.objectId);
        setNoopCaption(null);
        playSfx('pop-bubble');
        return;
      }
      if (activation.kind === 'put-down') {
        setCarryId(null);
        playSfx('tactile-clack');
        return;
      }
      if (activation.kind === 'inspect') {
        setCarryId(null);
        setNoopCaption(null);
        playSfx('pop-bubble');
        return;
      }
      setCarryId(null);
      if (activation.kind === 'none') {
        playSfx('alla-thud');
        setNoopCaption(activation.reason);
        return;
      }
      runAction(activation.action, activation.actorId, activation.targetId);
    },
    [activeState, carryId, isDemo, preset, runAction, submittedResult],
  );

  const handleVerb = useCallback(
    (verb: TableVerbId, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      setCarryId(null);
      if (actorId !== 'flask') return;
      if (verb === 'swirl') {
        runAction('swirl', 'flask', null);
        return;
      }
      if (verb === 'drain') {
        runAction('discard-trial', 'flask', null);
        return;
      }
      void targetId;
    },
    [isDemo, runAction, submittedResult],
  );

  const handleGateToggle = useCallback(
    (key: string, checked: boolean) => {
      if (isDemo || submittedResult || gateCleared) return;
      setGateChecks((prev) => ({ ...prev, [key]: checked }));
      setGateFeedback(null);
    },
    [gateCleared, isDemo, submittedResult],
  );

  const handleGateStart = useCallback(() => {
    if (isDemo || submittedResult || gateCleared) return;
    if (!isPreGateComplete(gateChecks, preset)) {
      playSfx('alla-thud');
      setGateFeedback({ tone: 'bad', text: 'Tick all four confirmations before starting.' });
      if (!isExam) coach.reportMistake('gate_incomplete');
      return;
    }
    setGateFeedback({
      tone: 'ok',
      text: 'Gate cleared — 3 verified gate marks banked. Burette controls are unlocked.',
    });
    runAction('start-gate', 'gate', null);
  }, [coach, gateChecks, gateCleared, isDemo, isExam, preset, runAction, submittedResult]);

  const handleCalcCheck = useCallback(
    (field: TitrationCalcField) => {
      if (isExam || submittedResult) return;
      const raw = field === 'v1' ? v1Input : field === 'n2' ? n2Input : massInput;
      const res = checkTitrationCalcField(field, raw, spec, acceptedHundredths, preset);
      setFieldHints((prev) => ({ ...prev, [field]: res }));
      playSfx(res.ok ? 'ding-sparkle' : 'alla-thud');
    },
    [acceptedHundredths, isExam, massInput, n2Input, preset, spec, submittedResult, v1Input],
  );

  const handleSubmitAttempt = useCallback(() => {
    if (isDemo || submittedResult) return;
    const graded = deriveTitrationTableAttempt(attemptInput);
    const reveal = buildTitrationTableReveal(spec, preset);
    const meta = buildTitrationTableMeta({
      spec,
      seed,
      log,
      concordantTrials: graded.concordance.concordantHundredths.length,
      loggedTrials: activeTrials.length,
      endpointQuality: graded.endpointQuality,
    });
    setSubmittedResult({ breakdown: graded.breakdown, readiness: graded.readiness, reveal });
    onSubmitAttempt({
      breakdown: graded.breakdown,
      imperfectionsOn:
        imperfections.buretteOvershoot ||
        imperfections.parallaxOffset ||
        imperfections.reactionDelay,
      notes: graded.notes,
      meta,
    });
    playSfx('ding-sparkle');
  }, [
    activeTrials,
    attemptInput,
    imperfections.buretteOvershoot,
    imperfections.parallaxOffset,
    imperfections.reactionDelay,
    isDemo,
    log,
    onSubmitAttempt,
    preset,
    seed,
    spec,
    submittedResult,
  ]);

  /* --------------------------------- View ------------------------------- */

  const allTicked = isPreGateComplete(gateChecks, preset);

  const coachCard = isExam ? null : (
    <section
      id="lt-coach-card"
      aria-label="Bench guidance"
      className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]"
    >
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
            className="min-h-11 min-w-11"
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
            className="min-h-11 min-w-11"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          {coach.view.clueCount > 0 ? (
            <Button
              variant={coach.view.showClue ? 'mango' : 'soft'}
              size="sm"
              sfx={false}
              onClick={() => coach.escalateClue()}
              className="min-h-11"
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
        <p className="mt-1.5 text-xs font-semibold leading-relaxed text-ink-2">{coach.view.clueText}</p>
      ) : null}
    </section>
  );

  const submittedReveal = submittedResult ? (
    <section
      id="lt-reveal-card"
      aria-label={submittedResult.reveal.ariaLabel}
      className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <h3 className="font-display text-base font-bold text-ink">
        {isExam
          ? 'Attempt submitted — ' +
            submittedResult.breakdown.earnedTotal +
            '/' +
            submittedResult.breakdown.maxTotal +
            ' verified marks'
          : submittedResult.reveal.title}
      </h3>
      {isExam ? (
        <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
          {submittedResult.breakdown.summary}
        </p>
      ) : null}
      {submittedResult.reveal.lines.map((line) => (
        <p key={line} className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
          {line}
        </p>
      ))}
      {!isExam ? (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {submittedResult.readiness.map((item) => (
            <li
              key={item.id}
              className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
            >
              {item.label}: {item.passed ? 'Pass' : 'Not yet'}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
        <strong className="text-ink">Viva:</strong> {vivaPrompt.explanation}
      </p>
    </section>
  ) : null;

  return (
    <div
      className="flex flex-col gap-4"
      data-lt-lab="true"
      data-lt-mode={mode}
      data-lt-stage={stageCurrent}
    >
      <TitrationGateCard
        items={preset.preGateItems}
        checks={gateChecks}
        onToggle={handleGateToggle}
        allTicked={allTicked}
        complete={gateCleared}
        locked={isExam && !gateCleared}
        examMode={isExam}
        timeRemainingSeconds={gateSeconds}
        feedback={gateFeedback}
        titrantName={preset.titrant.name}
        disabled={isDemo || submittedResult !== null}
        collapsed={gateCleared}
        onStart={handleGateStart}
      />

      <LabTableScene
        objectSet={objectSet}
        layoutEntries={wiring.layoutEntries}
        carryId={carryId}
        outcome={outcome}
        quip={quip?.text ?? null}
        quipNonce={quip?.nonce ?? 0}
        stageOrder={wiring.stageOrder}
        stageLabels={wiring.stageLabels}
        stageCurrent={stageCurrent}
        shelfLegend={wiring.shelfLegend}
        examMode={isExam}
        demoMode={isDemo}
        focusObjectId={isDemo ? demoFrame.focusObjectId : null}
        lastBeat={beatRef}
        locked={submittedResult !== null}
        onActivate={handleActivate}
        onVerb={handleVerb}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="accent" mono>
            {wiring.badge}
          </Badge>
          <span className="mono-num text-xs font-bold text-ink-2">Attempt {formatAttemptId(seed)}</span>
        </div>
        <span className="text-xs font-semibold text-ink-2">
          {activeTrials.length} trial{activeTrials.length === 1 ? '' : 's'} logged
        </span>
      </div>

      {coachCard}

      {isDemo ? null : (
        <TitrationTablePanel
          preset={preset}
          spec={spec}
          state={activeState}
          flaskState={flaskState}
          stage={stageCurrent}
          activeTrials={activeTrials}
          concordance={concordance}
          examMode={isExam}
          disabled={submittedResult !== null}
          submitted={submittedResult !== null}
          nearEndpoint={nearEndpoint}
          gateCleared={gateCleared}
          v1Input={v1Input}
          onV1InputChange={(value) => {
            if (submittedResult) return;
            setV1Input(value);
          }}
          n2Input={n2Input}
          onN2InputChange={(value) => {
            if (submittedResult) return;
            setN2Input(value);
          }}
          massInput={massInput}
          onMassInputChange={(value) => {
            if (submittedResult) return;
            setMassInput(value);
          }}
          fieldHints={fieldHints}
          onCheckField={handleCalcCheck}
          calcOpen={calcOpen}
          onOpenCalc={() => {
            if (submittedResult) return;
            setCalcManualOpen(true);
          }}
          vivaPrompt={vivaPrompt}
          vivaSelectedIndex={vivaSelectedIndex}
          onVivaSelect={(index) => {
            if (submittedResult) return;
            setVivaSelectedIndex(index);
          }}
          readiness={submittedResult ? submittedResult.readiness : liveReadiness}
          onSubmit={handleSubmitAttempt}
          highlightSubmit={!isExam && concordance.hasTwoConcordant}
          onDispense={(step) => runAction('dispense', 'burette', 'flask', step)}
          onSwirl={() => runAction('swirl', 'flask', null)}
          onLogTrial={() => runAction('log-trial', 'flask', null)}
          onDiscard={() => runAction('discard-trial', 'flask', null)}
        />
      )}

      {submittedReveal}
    </div>
  );
}

/** Keyed wrapper so mode / seed / New Attempt resets every piece of state atomically. */
export default function TitrationLabTable(props: ApparatusContract) {
  return (
    <TitrationLabTableInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { TitrationLabTable };
