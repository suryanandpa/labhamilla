/**
 * Lab Table — che-04 systematic salt analysis on the shared tabletop kernel (MIT License).
 *
 * The bench state is a pure derivation of (initial set, event log) through
 * `replayTableEvents`, so student play and Watch How share one single code path. Verbs
 * fire the closed workspace event vocabulary only; rows land in the shell Observations
 * table; grading runs the frozen salt engine through the bridge.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { LabTableScene } from '@/apparatus/shared/lab-table/scene/LabTableScene';
import {
  appendTableEvent,
  lastTableBeat,
  pickLabTableQuip,
  replayTableEvents,
} from '@/apparatus/shared/lab-table/eventLog';
import { applyVerb, type TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { SaltLogPanel } from './SaltLogPanel';
import { SALT_TABLE_COACH_STEPS, SALT_TABLE_QUIPS } from './saltTableCoachSteps';
import TitrationLabTable from './TitrationLabTable';
import { isTitrationTableLab } from './titrationTableLab';
import CoolingLabTable from './CoolingLabTable';
import { isCoolingTableLab } from './coolingTableLab';
import ZooLabTable from './ZooLabTable';
import { isZooTableLab } from './zooTableLab';
import {
  SALT_TABLE_ANION_MENU_ID,
  SALT_TABLE_CATION_MENU_ID,
  SALT_TABLE_CONCLUSION_MENUS,
  SALT_TABLE_FORMULA_COPY,
  SALT_TABLE_LAYOUT_ENTRIES,
  SALT_TABLE_PRELIMINARY_ID,
  SALT_TABLE_SHELF_BOTTLES,
  SALT_TABLE_SUBMIT_LABEL,
  buildSaltTableMeta,
  buildSaltTableReadiness,
  buildSaltTableReveal,
  buildSaltTableReactions,
  createSaltTableObjectSet,
  getSaltTableWiring,
  gradeSaltTableAttempt,
  noopOutcomeForCaption,
  replaySaltTableWithTints,
  resolveTableActivation,
  stationMenuFor,
  truthObservationFor,
  type SaltTableRow,
  type SaltTableStationMenu,
} from './saltTableLab';

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;

interface TrackedRow extends SaltTableRow {
  recordId: string;
}

interface StationSelection {
  observation: string | null;
  inference: string | null;
}

const EMPTY_SELECTION: StationSelection = { observation: null, inference: null };

function LabTableInner(props: ApparatusContract) {
  const {
    labId,
    mode,
    seed,
    imperfections,
    sessionReadings: _sessionReadings,
    onRecordReading,
    onSubmitAttempt,
    onCoachEvent,
    onActionEvent,
    onAutoDemoStateChange,
    demoStepIndex = 0,
  } = props;
  void _sessionReadings;

  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';
  const wiring = useMemo(() => getSaltTableWiring(labId), [labId]);
  const coachSteps = useMemo(() => SALT_TABLE_COACH_STEPS, []);
  const demoFrames = wiring.demoFrames;

  const spec = useMemo(() => wiring.generateSpec(seed, mode), [wiring, seed, mode]);
  const vivaPrompt = useMemo(() => wiring.pickViva(seed, mode), [wiring, seed, mode]);
  const reactions = useMemo(() => buildSaltTableReactions(spec), [spec]);
  const initialSet = useMemo(() => createSaltTableObjectSet(), []);

  const coach = useCoachEngine({ steps: coachSteps, mode, playSound: !isExam });

  /* ------------------------------ Bench state --------------------------- */
  const [log, setLog] = useState(() => [] as ReturnType<typeof appendTableEvent>);
  const [carryId, setCarryId] = useState<string | null>(null);
  const [selections, setSelections] = useState<Record<string, StationSelection>>({});
  const [trackedRows, setTrackedRows] = useState<TrackedRow[]>([]);
  const [logFeedback, setLogFeedback] = useState<Feedback>(null);
  const [noopCaption, setNoopCaption] = useState<string | null>(null);
  const [quip, setQuip] = useState<{ text: string; nonce: number } | null>(null);

  /* ------------------------------ Conclusion ---------------------------- */
  const [conclusionValues, setConclusionValues] = useState<Record<string, string | null>>({});
  const [formulaInput, setFormulaInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly { id: string; label: string; passed: boolean; detail: string }[];
    reveal: { title: string; ariaLabel: string; lines: readonly string[] };
  } | null>(null);

  const rowCounterRef = useRef(1);
  const quipNonceRef = useRef(0);

  /* ------------------------ Watch How (controlled) ---------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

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
  const activeLog = isDemo ? demoFrame.events : log;
  const objectSet = useMemo(
    () => replaySaltTableWithTints(initialSet, activeLog, reactions),
    [initialSet, activeLog, reactions],
  );

  /** The last resolved beat: its outcome, its station rule and the verb that fired it. */
  const lastBeat = useMemo(() => {
    if (activeLog.length === 0) return null;
    const prefix = activeLog.slice(0, activeLog.length - 1);
    const last = activeLog[activeLog.length - 1];
    const before = replayTableEvents(initialSet, prefix, reactions);
    const result = applyVerb(before, last.verb, last.actorId, last.targetId, reactions, {
      seq: last.seq,
    });
    return {
      verb: last.verb,
      outcome: result.outcome,
      stationId: result.event.reactionRuleId,
    };
  }, [activeLog, initialSet, reactions]);

  /** The latest logged beat (identity-stable per log change): drives the scene close-up camera. */
  const beatRef = useMemo(() => lastTableBeat(activeLog), [activeLog]);

  const stationId = lastBeat?.stationId && stationMenuFor(lastBeat.stationId) ? lastBeat.stationId : null;
  const stationMenu: SaltTableStationMenu | null = stationId ? stationMenuFor(stationId) : null;
  const outcomeCaption = lastBeat?.outcome?.caption ?? null;
  const sceneOutcome = noopCaption ? noopOutcomeForCaption(noopCaption) : (lastBeat?.outcome ?? null);
  const activeSelection = stationId ? selections[stationId] ?? EMPTY_SELECTION : EMPTY_SELECTION;

  const activeRows = useMemo<SaltTableRow[]>(
    () => trackedRows.map((row) => ({ stationId: row.stationId, observation: row.observation, inference: row.inference })),
    [trackedRows],
  );

  const latestRowForStation = useMemo(() => {
    const latest = new Map<string, TrackedRow>();
    for (const row of trackedRows) latest.set(row.stationId, row);
    return latest;
  }, [trackedRows]);

  const rowAlreadyLogged = stationId ? latestRowForStation.has(stationId) : false;
  const loggedRow = stationId ? latestRowForStation.get(stationId) : undefined;
  const canLog = Boolean(
    !isDemo &&
      stationMenu &&
      outcomeCaption &&
      activeSelection.observation !== null &&
      activeSelection.inference !== null &&
      (!loggedRow ||
        loggedRow.observation !== activeSelection.observation ||
        loggedRow.inference !== activeSelection.inference),
  );

  const attemptInputs = useMemo(
    () => ({
      log,
      rows: activeRows,
      conclusions: conclusionValues,
      formulaInput,
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
    }),
    [log, activeRows, conclusionValues, formulaInput, vivaSelectedIndex, vivaPrompt],
  );

  const liveReadiness = useMemo(
    () => buildSaltTableReadiness(attemptInputs, spec),
    [attemptInputs, spec],
  );

  const stageCurrent = useMemo(() => wiring.deriveStage(activeRows), [wiring, activeRows]);

  /* ------------------------------ Handlers ------------------------------ */

  const runVerb = useCallback(
    (verb: TableVerbId, actorId: string, targetId: string | null) => {
      const result = applyVerb(objectSet, verb, actorId, targetId, reactions, { seq: log.length });
      if (result.outcome?.refused) {
        playSfx('alla-thud');
        setNoopCaption(result.outcome.caption);
        return;
      }
      const nextLog = appendTableEvent(log, result.event);
      setLog(nextLog);
      setNoopCaption(null);
      playSfx(result.beat.sfx);
      const nextQuip = pickLabTableQuip(SALT_TABLE_QUIPS[verb], nextLog, verb);
      if (nextQuip) {
        quipNonceRef.current += 1;
        setQuip({ text: nextQuip, nonce: quipNonceRef.current });
      }
      if (result.event.reactionRuleId === SALT_TABLE_PRELIMINARY_ID) {
        onActionEvent('setup_complete');
        onCoachEvent('setup_complete');
        if (!isExam) coach.reportAction('setup_complete');
      }
    },
    [coach, isExam, log, objectSet, onActionEvent, onCoachEvent, reactions],
  );

  const handleActivate = useCallback(
    (objectId: string) => {
      if (isDemo || submittedResult) return;
      const activation = resolveTableActivation(carryId, objectId, objectSet);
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
      setCarryId(null);
      if (activation.kind === 'none') {
        playSfx('alla-thud');
        setNoopCaption(activation.reason);
        return;
      }
      runVerb(activation.verb, activation.actorId, activation.targetId);
    },
    [carryId, isDemo, objectSet, runVerb, submittedResult],
  );

  const handleVerb = useCallback(
    (verb: TableVerbId, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      setCarryId(null);
      runVerb(verb, actorId, targetId);
    },
    [isDemo, runVerb, submittedResult],
  );

  const handleSelectChoice = useCallback(
    (kind: 'observation' | 'inference', value: string) => {
      if (isDemo || submittedResult || !stationId) return;
      setSelections((prev) => ({
        ...prev,
        [stationId]: { ...(prev[stationId] ?? EMPTY_SELECTION), [kind]: value },
      }));
    },
    [isDemo, stationId, submittedResult],
  );

  const handleLogRow = useCallback(() => {
    if (isDemo || submittedResult || !stationMenu || !stationId) return;
    const observation = activeSelection.observation;
    const inference = activeSelection.inference;
    if (!observation || !inference || !outcomeCaption) {
      playSfx('alla-thud');
      setLogFeedback({ tone: 'bad', text: 'Perform the test, then choose both an observation and an inference.' });
      return;
    }
    if (!canLog) return;

    const timestamp = Date.now();
    const rowSerial = rowCounterRef.current;
    rowCounterRef.current += 1;
    const values: Record<string, string> = {
      test: stationMenu.label,
      observation,
      inference,
    };
    const record: ObservationRecord = {
      id: createObservationId(labId + '-' + wiring.labSlug, rowSerial, timestamp),
      labId,
      timestamp,
      values,
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextRows: TrackedRow[] = [
      ...trackedRows,
      { recordId: record.id, stationId, observation, inference },
    ];
    setTrackedRows(nextRows);

    if (isExam) {
      playSfx('pop-bubble');
      setLogFeedback({ tone: 'ok', text: 'Row logged.' });
      return;
    }

    coach.reportReadings(nextRows.length);
    const truth = truthObservationFor(spec, stationId);
    if (observation === truth) {
      playSfx('ding-sparkle');
      setLogFeedback({ tone: 'ok', text: 'Row recorded: ' + stationMenu.label + '.' });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      setLogFeedback({
        tone: 'bad',
        text: 'That observation does not match the bench output — check the observation menu again.',
      });
    }
  }, [
    activeSelection,
    canLog,
    coach,
    isDemo,
    isExam,
    labId,
    onActionEvent,
    onCoachEvent,
    onRecordReading,
    outcomeCaption,
    spec,
    stationId,
    stationMenu,
    submittedResult,
    trackedRows,
    wiring.labSlug,
  ]);

  const handleSubmitAttempt = useCallback(() => {
    if (isDemo || submittedResult) return;
    const graded = gradeSaltTableAttempt(attemptInputs, spec);
    const reveal = buildSaltTableReveal(spec);
    const meta = buildSaltTableMeta({
      spec,
      seed,
      conclusions: conclusionValues,
      formulaInput,
      log,
    });
    setSubmittedResult({ breakdown: graded.breakdown, readiness: graded.readiness, reveal });
    onSubmitAttempt({
      breakdown: graded.breakdown,
      imperfectionsOn: imperfections.reactionDelay,
      notes: graded.notes,
      meta,
    });
    playSfx('ding-sparkle');
  }, [
    attemptInputs,
    conclusionValues,
    formulaInput,
    imperfections.reactionDelay,
    isDemo,
    log,
    onSubmitAttempt,
    seed,
    spec,
    submittedResult,
  ]);

  /* --------------------------------- View ------------------------------- */

  const shelfLegend = useMemo(
    () => SALT_TABLE_SHELF_BOTTLES.map((bottle) => ({ id: bottle.id, label: bottle.label })),
    [],
  );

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
      <LabTableScene
        objectSet={objectSet}
        layoutEntries={SALT_TABLE_LAYOUT_ENTRIES}
        carryId={carryId}
        outcome={sceneOutcome}
        quip={quip?.text ?? null}
        quipNonce={quip?.nonce ?? 0}
        stageOrder={wiring.stageOrder}
        stageLabels={wiring.stageLabels}
        stageCurrent={stageCurrent}
        shelfLegend={shelfLegend}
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
            Salt analysis
          </Badge>
          <span className="mono-num text-xs font-bold text-ink-2">Attempt {formatAttemptId(seed)}</span>
        </div>
        <span className="text-xs font-semibold text-ink-2">
          {trackedRows.length} row{trackedRows.length === 1 ? '' : 's'} recorded
        </span>
      </div>

      {coachCard}

      {isDemo ? null : (
        <SaltLogPanel
          stationMenu={stationMenu}
          testLabel={stationMenu?.label ?? null}
          outcomeCaption={outcomeCaption}
          noticeCaption={noopCaption}
          observationChoice={activeSelection.observation}
          inferenceChoice={activeSelection.inference}
          onObservationChange={(value) => handleSelectChoice('observation', value)}
          onInferenceChange={(value) => handleSelectChoice('inference', value)}
          onLogRow={handleLogRow}
          canLog={canLog}
          rowAlreadyLogged={rowAlreadyLogged}
          logFeedback={logFeedback}
          conclusionMenus={SALT_TABLE_CONCLUSION_MENUS}
          conclusionValues={conclusionValues}
          onConclusionChange={(menuId, value) => {
            if (isDemo || submittedResult) return;
            setConclusionValues((prev) => ({ ...prev, [menuId]: value }));
          }}
          formulaLabel={SALT_TABLE_FORMULA_COPY.label}
          formulaAriaLabel={SALT_TABLE_FORMULA_COPY.ariaLabel}
          formulaPlaceholder={isExam ? SALT_TABLE_FORMULA_COPY.examPlaceholder : SALT_TABLE_FORMULA_COPY.placeholder}
          formulaInput={formulaInput}
          onFormulaInputChange={(value) => {
            if (isDemo || submittedResult) return;
            setFormulaInput(value);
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
          highlightSubmit={
            !isExam &&
            activeRows.some((row) => row.stationId === 'ttr-stn-cation-confirm') &&
            conclusionValues[SALT_TABLE_ANION_MENU_ID] !== undefined &&
            conclusionValues[SALT_TABLE_CATION_MENU_ID] !== undefined
          }
          submitLabel={SALT_TABLE_SUBMIT_LABEL}
        />
      )}

      {submittedReveal}
    </div>
  );
}

/** Keyed wrapper so mode / seed / New Attempt resets every piece of state atomically. */
export default function LabTable(props: ApparatusContract) {
  if (isTitrationTableLab(props.labId)) return <TitrationLabTable {...props} />;
  if (isCoolingTableLab(props.labId)) return <CoolingLabTable {...props} />;
  if (isZooTableLab(props.labId)) return <ZooLabTable {...props} />;
  return (
    <LabTableInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { LabTable };
