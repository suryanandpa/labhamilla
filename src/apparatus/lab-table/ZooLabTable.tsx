/**
 * Lab Table — zoo-01 biomolecule tests and zoo-02 urine analysis on the shared tabletop
 * kernel (MIT License).
 *
 * The bench state is a pure derivation of (initial state, zoo event log) through the
 * bridge's replayable reducer, so student play and Watch How share one single code path.
 * Seeded unknowns, station truth tables, viva picks and practice grading delegate to the
 * frozen test-tube-rack engine; rows land in the shell Observations table.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { LabTableScene } from '@/apparatus/shared/lab-table/scene/LabTableScene';
import {
  lastTableBeat,
  pickLabTableQuip,
  type TableBeatRef,
} from '@/apparatus/shared/lab-table/eventLog';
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
import { ZooTablePanel } from './ZooTablePanel';
import { ZOO_TABLE_QUIPS } from './zooTableCoachSteps';
import {
  ZOO_TABLE_RUBRIC_NOTES,
  appendZooTableEvent,
  getZooTableWiring,
  resolveZooTableActivation,
  zooTableObservationValues,
  zooTableOutcomeOfCaption,
  zooTableSampleLabel,
  zooTableStationMenu,
  type ZooTableActionKind,
  type ZooTableAttemptInput,
  type ZooTableAttemptRow,
  type ZooTableLog,
  type ZooTableReadinessItem,
  type ZooTableReveal,
} from './zooTableLab';

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;

interface TrackedRow {
  recordId: string;
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
}

interface StationSelection {
  observation: string | null;
  inference: string | null;
}

const EMPTY_SELECTION: StationSelection = { observation: null, inference: null };

function ZooLabTableInner(props: ApparatusContract) {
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
  const wiring = useMemo(() => getZooTableWiring(labId), [labId]);
  const demoFrames = wiring.demoFrames;

  const spec = useMemo(() => wiring.generateSpec(seed, mode), [wiring, seed, mode]);
  const vivaPrompt = useMemo(() => wiring.pickViva(seed, mode), [wiring, seed, mode]);
  const initial = useMemo(() => wiring.createInitialState(), [wiring]);

  const coach = useCoachEngine({ steps: wiring.coachSteps, mode, playSound: !isExam });

  /* ------------------------------ Bench state --------------------------- */
  const [log, setLog] = useState<ZooTableLog>([]);
  const [carryId, setCarryId] = useState<string | null>(null);
  const [quip, setQuip] = useState<{ text: string; nonce: number } | null>(null);
  const [noopCaption, setNoopCaption] = useState<string | null>(null);

  /* --------------------------- Record + viva ---------------------------- */
  const [selections, setSelections] = useState<Record<string, StationSelection>>({});
  const [conclusionValues, setConclusionValues] = useState<Record<string, string | null>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [trackedRows, setTrackedRows] = useState<TrackedRow[]>([]);
  const [logFeedback, setLogFeedback] = useState<Feedback>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly ZooTableReadinessItem[];
    reveal: ZooTableReveal;
  } | null>(null);

  const rowCounterRef = useRef(1);
  const quipNonceRef = useRef(0);

  /* ------------------------ Watch How (controlled) ---------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const activeLog: ZooTableLog = isDemo ? demoFrame.events : log;
  const activeState = useMemo(
    () => wiring.replay(initial, activeLog, spec),
    [wiring, initial, activeLog, spec],
  );
  const objectSet = useMemo(() => wiring.createObjectSet(activeState), [wiring, activeState]);
  const beatRef = useMemo<TableBeatRef | null>(() => lastTableBeat(activeLog), [activeLog]);

  /** The last logged beat re-run deterministically to derive its station and captions. */
  const lastResult = useMemo(() => {
    if (activeLog.length === 0) return null;
    const last = activeLog[activeLog.length - 1];
    const before = wiring.replay(initial, activeLog.slice(0, activeLog.length - 1), spec);
    return wiring.runAction(before, last.action, last.actorId, last.targetId, spec);
  }, [activeLog, initial, spec, wiring]);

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

  /* --------------------------- Derived bench ---------------------------- */
  const outcomeCaption =
    noopCaption ?? lastResult?.outcome?.caption ?? lastResult?.noopCaption ?? null;

  const sceneOutcome = useMemo<ReactionOutcome | null>(() => {
    if (noopCaption) return zooTableOutcomeOfCaption(noopCaption);
    if (lastResult?.outcome) return lastResult.outcome;
    if (lastResult?.noopCaption) return zooTableOutcomeOfCaption(lastResult.noopCaption);
    return null;
  }, [lastResult, noopCaption]);

  const activeStationId =
    lastResult?.stationId && zooTableStationMenu(labId, lastResult.stationId)
      ? lastResult.stationId
      : null;
  const activeStationMenu = activeStationId ? zooTableStationMenu(labId, activeStationId) : null;
  const activeSampleId = lastResult?.sampleId ?? null;
  const selectionKey =
    activeStationId && activeSampleId ? activeStationId + ':' + activeSampleId : null;
  const activeSelection = selectionKey
    ? selections[selectionKey] ?? EMPTY_SELECTION
    : EMPTY_SELECTION;

  const activeRows = useMemo<ZooTableAttemptRow[]>(() => {
    const liveIds = new Set(sessionReadings.map((row) => row.id));
    return trackedRows
      .filter((row) => liveIds.has(row.recordId))
      .map((row) => ({
        stationId: row.stationId,
        sampleId: row.sampleId,
        observation: row.observation,
        inference: row.inference,
      }));
  }, [sessionReadings, trackedRows]);

  const latestRowForKey = useMemo(() => {
    const latest = new Map<string, TrackedRow>();
    for (const row of trackedRows) latest.set(row.stationId + ':' + row.sampleId, row);
    return latest;
  }, [trackedRows]);

  const loggedRow = selectionKey ? latestRowForKey.get(selectionKey) : undefined;
  const rowAlreadyLogged = Boolean(loggedRow);
  const canLog = Boolean(
    !isDemo &&
      activeStationId &&
      activeSampleId &&
      outcomeCaption &&
      activeSelection.observation !== null &&
      activeSelection.inference !== null &&
      (!loggedRow ||
        loggedRow.observation !== activeSelection.observation ||
        loggedRow.inference !== activeSelection.inference),
  );

  const attemptInput = useMemo<ZooTableAttemptInput>(
    () => ({
      rows: activeRows,
      conclusions: conclusionValues,
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
    }),
    [activeRows, conclusionValues, vivaPrompt.correctIndex, vivaSelectedIndex],
  );

  const liveReadiness = useMemo(
    () => wiring.buildReadiness(attemptInput, spec),
    [attemptInput, spec, wiring],
  );

  const stageCurrent = useMemo(() => wiring.deriveStage(activeRows), [wiring, activeRows]);

  /* ------------------------------ Handlers ------------------------------ */

  const runAction = useCallback(
    (action: ZooTableActionKind, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      const result = wiring.runAction(activeState, action, actorId, targetId, spec);
      if (result.refused) {
        playSfx('alla-thud');
        setNoopCaption(result.noopCaption);
        return;
      }
      const nextLog = appendZooTableEvent(log, result.event);
      setLog(nextLog);
      setNoopCaption(null);
      playSfx(beatFor(result.verb).sfx);
      const nextQuip = pickLabTableQuip(ZOO_TABLE_QUIPS[result.verb], nextLog, result.verb);
      if (nextQuip) {
        quipNonceRef.current += 1;
        setQuip({ text: nextQuip, nonce: quipNonceRef.current });
      }
      if (result.milestone) {
        onActionEvent(result.milestone);
        onCoachEvent(result.milestone);
        if (!isExam) coach.reportAction(result.milestone);
      }
    },
    [
      activeState,
      coach,
      isDemo,
      isExam,
      log,
      onActionEvent,
      onCoachEvent,
      spec,
      submittedResult,
      wiring,
    ],
  );

  const handleActivate = useCallback(
    (objectId: string) => {
      if (isDemo || submittedResult) return;
      const activation = resolveZooTableActivation(labId, carryId, objectId, activeState, spec);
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
      if (activation.kind === 'action') {
        setCarryId(null);
        setNoopCaption(null);
        runAction(activation.action, activation.actorId, activation.targetId);
        return;
      }
      setCarryId(null);
      playSfx('alla-thud');
      setNoopCaption(activation.reason);
    },
    [activeState, carryId, isDemo, labId, runAction, spec, submittedResult],
  );

  const handleVerb = useCallback(
    (verb: TableVerbId, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      setCarryId(null);
      if (verb === 'pour') {
        runAction('add-reagent', actorId, targetId);
        return;
      }
      if (verb === 'heat') {
        runAction('heat-sample', actorId, targetId);
        return;
      }
      if (verb === 'scoop') {
        runAction('scoop-powder', actorId, targetId);
      }
    },
    [isDemo, runAction, submittedResult],
  );

  const handleSelectChoice = useCallback(
    (kind: 'observation' | 'inference', value: string) => {
      if (isDemo || submittedResult || !selectionKey) return;
      setSelections((prev) => ({
        ...prev,
        [selectionKey]: { ...(prev[selectionKey] ?? EMPTY_SELECTION), [kind]: value },
      }));
    },
    [isDemo, selectionKey, submittedResult],
  );

  const handleLogRow = useCallback(() => {
    if (isDemo || submittedResult || !activeStationId || !activeSampleId) return;
    const observation = activeSelection.observation;
    const inference = activeSelection.inference;
    if (!observation || !inference) {
      playSfx('alla-thud');
      setLogFeedback({
        tone: 'bad',
        text: 'Perform the test, then choose both an observation and an inference.',
      });
      return;
    }
    if (!canLog) return;

    const timestamp = Date.now();
    const rowSerial = rowCounterRef.current;
    rowCounterRef.current += 1;
    const recordId = createObservationId(labId + '-' + wiring.labSlug, rowSerial, timestamp);
    const values = zooTableObservationValues(
      labId,
      activeStationId,
      activeSampleId,
      observation,
      inference,
    );
    const record: ObservationRecord = { id: recordId, labId, timestamp, values };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextRows: TrackedRow[] = [
      ...trackedRows,
      { recordId, stationId: activeStationId, sampleId: activeSampleId, observation, inference },
    ];
    setTrackedRows(nextRows);

    if (isExam) {
      playSfx('pop-bubble');
      setLogFeedback({ tone: 'ok', text: 'Row logged.' });
      return;
    }

    coach.reportReadings(nextRows.length);
    const truth = wiring.observationFor(activeStationId, activeSampleId, spec);
    if (observation === truth) {
      playSfx('ding-sparkle');
      setLogFeedback({ tone: 'ok', text: 'Row recorded.' });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setLogFeedback({
        tone: 'bad',
        text: 'That observation does not match the bench output — check the observation menu again.',
      });
    }
  }, [
    activeSampleId,
    activeSelection,
    activeStationId,
    canLog,
    coach,
    isDemo,
    isExam,
    labId,
    onActionEvent,
    onCoachEvent,
    onRecordReading,
    spec,
    submittedResult,
    trackedRows,
    wiring,
  ]);

  const handleSubmitAttempt = useCallback(() => {
    if (isDemo || submittedResult) return;
    const graded = wiring.grade(attemptInput, spec);
    const reveal = wiring.buildReveal(spec);
    const meta = wiring.buildMeta({ spec, seed, conclusions: conclusionValues, log });
    setSubmittedResult({ breakdown: graded.breakdown, readiness: graded.readiness, reveal });
    onSubmitAttempt({
      breakdown: graded.breakdown,
      imperfectionsOn: imperfections.reactionDelay,
      notes: graded.notes,
      meta,
    });
    playSfx('ding-sparkle');
  }, [
    attemptInput,
    conclusionValues,
    imperfections.reactionDelay,
    isDemo,
    log,
    onSubmitAttempt,
    seed,
    spec,
    submittedResult,
    wiring,
  ]);

  /* --------------------------------- View ------------------------------- */

  const rubricNote = ZOO_TABLE_RUBRIC_NOTES[wiring.labSlug === 'zoo-bio' ? 'bio' : 'urine'];
  const idleInstruction =
    wiring.labSlug === 'zoo-bio'
      ? 'Pick a reagent bottle, tap a sample tube, then record what you see.'
      : 'Pick a reagent or the sulphur powder, tap the urine tube, then record what you see.';
  const highlightSubmit =
    !isExam && wiring.conclusionMenus.every((menu) => Boolean(conclusionValues[menu.id]));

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
            ' practice checkpoints'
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
      <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold leading-relaxed text-ink-2">
        {rubricNote}
      </p>
      <p className="mt-1.5 text-xs font-semibold leading-relaxed text-ink-2">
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
      <LabTableScene
        objectSet={objectSet}
        layoutEntries={wiring.layoutEntries}
        carryId={carryId}
        outcome={sceneOutcome}
        quip={quip?.text ?? null}
        quipNonce={quip?.nonce ?? 0}
        stageOrder={wiring.stageOrder}
        stageLabels={wiring.stageLabels}
        stageCurrent={stageCurrent}
        shelfLegend={wiring.legend}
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
          {activeRows.length} row{activeRows.length === 1 ? '' : 's'} recorded
        </span>
      </div>

      {coachCard}

      {isDemo ? null : (
        <ZooTablePanel
          stationMenu={activeStationMenu}
          sampleLabel={activeSampleId ? zooTableSampleLabel(labId, activeSampleId) : null}
          outcomeCaption={outcomeCaption}
          idleInstruction={idleInstruction}
          observationChoice={activeSelection.observation}
          inferenceChoice={activeSelection.inference}
          onObservationChange={(value) => handleSelectChoice('observation', value)}
          onInferenceChange={(value) => handleSelectChoice('inference', value)}
          onLogRow={handleLogRow}
          canLog={canLog}
          rowAlreadyLogged={rowAlreadyLogged}
          logFeedback={logFeedback}
          conclusionMenus={wiring.conclusionMenus}
          conclusionValues={conclusionValues}
          onConclusionChange={(menuId, value) => {
            if (isDemo || submittedResult) return;
            setConclusionValues((prev) => ({ ...prev, [menuId]: value }));
          }}
          vivaPrompt={vivaPrompt}
          vivaSelectedIndex={vivaSelectedIndex}
          onVivaSelect={(index) => {
            if (isDemo || submittedResult) return;
            setVivaSelectedIndex(index);
          }}
          readiness={submittedResult ? submittedResult.readiness : liveReadiness}
          examMode={isExam}
          disabled={isDemo}
          submitted={submittedResult !== null}
          onSubmit={handleSubmitAttempt}
          highlightSubmit={highlightSubmit}
          vivaFootnote={wiring.vivaFootnote}
        />
      )}

      {submittedReveal}
    </div>
  );
}

/** Keyed wrapper so mode / seed / New Attempt resets every piece of state atomically. */
export default function ZooLabTable(props: ApparatusContract) {
  return (
    <ZooLabTableInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { ZooLabTable };
