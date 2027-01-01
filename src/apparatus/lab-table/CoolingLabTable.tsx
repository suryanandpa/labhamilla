/**
 * Lab Table — phy-a-12 rate of cooling on the shared tabletop kernel (MIT License).
 *
 * The bench state is a pure derivation of (initial state, cooling event log) through the
 * bridge's replayable reducer, so student play and Watch How share one single code path.
 * The deterministic model clock advances only through the logged advance-minute action;
 * rows land in the shell Observations table; grading runs the shared physics rubric.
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
import { CoolingTablePanel } from './CoolingTablePanel';
import { COOLING_TABLE_QUIPS } from './coolingTableCoachSteps';
import {
  appendCoolingEvent,
  buildCoolingTableMeta,
  buildCoolingTableReveal,
  checkCoolingKInput,
  computeReadingOffsetMin,
  coolingTableObjectSet,
  coolingTableObservationValues,
  createInitialCoolingState,
  deriveCoolingStage,
  deriveCoolingTableAttempt,
  deriveCoolingTableReadiness,
  getCoolingTableWiring,
  replayCoolingEvents,
  resolveCoolingActivation,
  runCoolingAction,
  type CheckCoolingKResult,
  type CoolingAttemptInput,
  type CoolingFormulaChecks,
  type CoolingReadinessItem,
  type CoolingTableActionKind,
  type CoolingTableLog,
  type CoolingTableReadingRecord,
  type CoolingTableReveal,
} from './coolingTableLab';

type TypedRow = { timeRaw: string; tempRaw: string; excessRaw: string };

function CoolingLabTableInner(props: ApparatusContract) {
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
  const wiring = useMemo(() => getCoolingTableWiring(labId), [labId]);
  const demoFrames = wiring.demoFrames;

  const spec = useMemo(() => wiring.generateSpec(seed, mode), [wiring, seed, mode]);
  const vivaPrompt = useMemo(() => wiring.pickViva(seed, mode, spec), [wiring, seed, mode, spec]);
  const initial = useMemo(() => createInitialCoolingState(), []);

  const coach = useCoachEngine({ steps: wiring.coachSteps, mode, playSound: !isExam });

  /* ------------------------------ Bench state --------------------------- */
  const [log, setLog] = useState<CoolingTableLog>([]);
  const [carryId, setCarryId] = useState<string | null>(null);
  const [quip, setQuip] = useState<{ text: string; nonce: number } | null>(null);
  const [noopCaption, setNoopCaption] = useState<string | null>(null);

  /* --------------------------- Record + calculator ---------------------- */
  const [formulaChecks, setFormulaChecks] = useState<CoolingFormulaChecks>({
    proportionality: false,
    rateEquation: false,
    logLinear: false,
    summaryLaw: false,
  });
  const [timeInput, setTimeInput] = useState('');
  const [tempInput, setTempInput] = useState('');
  const [excessInput, setExcessInput] = useState('');
  const [kInput, setKInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [kHint, setKHint] = useState<CheckCoolingKResult | null>(null);
  const [rowRecordIds, setRowRecordIds] = useState<Readonly<Record<number, string>>>({});
  const [typedRows, setTypedRows] = useState<Readonly<Record<number, TypedRow>>>({});
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly CoolingReadinessItem[];
    reveal: CoolingTableReveal;
  } | null>(null);

  const quipNonceRef = useRef(0);

  /* ------------------------ Watch How (controlled) ---------------------- */
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const activeLog: CoolingTableLog = isDemo ? demoFrame.events : log;
  const activeState = useMemo(
    () => replayCoolingEvents(initial, activeLog, spec),
    [initial, activeLog, spec],
  );
  const objectSet = useMemo(() => coolingTableObjectSet(activeState, spec), [activeState, spec]);
  const stageCurrent = useMemo(() => deriveCoolingStage(activeState), [activeState]);
  const beatRef = useMemo<TableBeatRef | null>(() => lastTableBeat(activeLog), [activeLog]);

  /** The last logged beat re-run deterministically to derive its captions + milestone. */
  const lastResult = useMemo(() => {
    if (activeLog.length === 0) return null;
    const last = activeLog[activeLog.length - 1];
    const before = replayCoolingEvents(initial, activeLog.slice(0, activeLog.length - 1), spec);
    return runCoolingAction(before, last.action, last.actorId, last.targetId, spec);
  }, [activeLog, initial, spec]);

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
  const activeReadings = useMemo<readonly CoolingTableReadingRecord[]>(() => {
    if (isDemo) return activeState.readings;
    const liveIds = new Set(sessionReadings.map((row) => row.id));
    return activeState.readings.filter((record) => {
      const recordId = rowRecordIds[record.index];
      return recordId === undefined || liveIds.has(recordId);
    });
  }, [activeState, isDemo, sessionReadings, rowRecordIds]);

  const caption =
    noopCaption ?? (lastResult ? (isExam ? lastResult.examCaption : lastResult.guidedCaption) : null);
  const outcome: ReactionOutcome | null = caption
    ? {
        kind: 'none',
        caption,
        glyph: { shape: 'clear', tintHex: '#F3E8DC' },
      }
    : null;

  const attemptInput = useMemo<CoolingAttemptInput>(() => {
    const rows = activeReadings.map((record) => {
      const typed = typedRows[record.index];
      return {
        trialSlot: record.index,
        timeRaw: typed?.timeRaw ?? '',
        tempRaw: typed?.tempRaw ?? '',
        excessRaw: typed?.excessRaw ?? '',
      };
    });
    const truths = activeReadings.map((record) => ({
      index: record.index,
      tMin: record.tMin,
      thetaTrueC: record.thetaTrueC,
    }));
    return {
      spec,
      trueReadingOffsetMin: computeReadingOffsetMin(seed, false),
      formulaFlags: formulaChecks,
      surroundingsNoted: activeState.surroundingsNoted,
      filled: activeState.filled,
      rows,
      truths,
      kFromSlopeResult: kInput,
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    };
  }, [
    activeReadings,
    activeState.filled,
    activeState.surroundingsNoted,
    formulaChecks,
    kInput,
    seed,
    spec,
    typedRows,
    vivaPrompt.correctIndex,
    vivaSelectedIndex,
  ]);
  const liveReadiness = useMemo(() => deriveCoolingTableReadiness(attemptInput), [attemptInput]);

  /* ------------------------------ Handlers ------------------------------ */

  const runAction = useCallback(
    (action: CoolingTableActionKind, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      const result = runCoolingAction(activeState, action, actorId, targetId, spec);
      if (!result.event) {
        playSfx('alla-thud');
        setNoopCaption(result.guidedCaption);
        return;
      }
      const nextLog = appendCoolingEvent(log, result.event);
      setLog(nextLog);
      setNoopCaption(null);
      playSfx(beatFor(result.verb).sfx);
      const nextQuip = pickLabTableQuip(COOLING_TABLE_QUIPS[result.verb], nextLog, result.verb);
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
      if (action === 'log-reading') {
        const readingRecord = result.state.readings[result.state.readings.length - 1];
        if (readingRecord) {
          const timestamp = Date.now();
          const recordId = createObservationId(labId + '-cooling', readingRecord.index, timestamp);
          const typedRow: TypedRow = {
            timeRaw: timeInput.trim(),
            tempRaw: tempInput.trim(),
            excessRaw: excessInput.trim(),
          };
          setRowRecordIds((prev) => ({ ...prev, [readingRecord.index]: recordId }));
          setTypedRows((prev) => ({ ...prev, [readingRecord.index]: typedRow }));
          const record: ObservationRecord = {
            id: recordId,
            labId,
            timestamp,
            values: coolingTableObservationValues(typedRow),
          };
          onRecordReading(record);
          setTimeInput('');
          setTempInput('');
          setExcessInput('');
          if (!isExam) coach.reportReadings(result.state.readings.length);
        }
      }
    },
    [
      activeState,
      coach,
      excessInput,
      isDemo,
      isExam,
      labId,
      log,
      onActionEvent,
      onCoachEvent,
      onRecordReading,
      spec,
      submittedResult,
      tempInput,
      timeInput,
    ],
  );

  const handleActivate = useCallback(
    (objectId: string) => {
      if (isDemo || submittedResult) return;
      const activation = resolveCoolingActivation(carryId, objectId, activeState, spec);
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
    [activeState, carryId, isDemo, runAction, spec, submittedResult],
  );

  const handleVerb = useCallback(
    (verb: TableVerbId, actorId: string, targetId: string | null) => {
      if (isDemo || submittedResult) return;
      setCarryId(null);
      if (actorId !== 'stirrer') return;
      if (verb === 'stir') {
        runAction('stir', 'stirrer', 'calorimeter');
        return;
      }
      void targetId;
    },
    [isDemo, runAction, submittedResult],
  );

  const handleCheckK = useCallback(() => {
    if (isExam || submittedResult) return;
    const res = checkCoolingKInput(kInput, spec);
    setKHint(res);
    playSfx(res.ok ? 'ding-sparkle' : 'alla-thud');
  }, [isExam, kInput, spec, submittedResult]);

  const handleSubmitAttempt = useCallback(() => {
    if (isDemo || submittedResult) return;
    const graded = deriveCoolingTableAttempt(attemptInput);
    const reveal = buildCoolingTableReveal(spec);
    const meta = buildCoolingTableMeta({ spec, seed, log });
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
    imperfections.reactionDelay,
    isDemo,
    log,
    onSubmitAttempt,
    seed,
    spec,
    submittedResult,
  ]);

  /* --------------------------------- View ------------------------------- */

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
          {activeReadings.length} reading{activeReadings.length === 1 ? '' : 's'} logged
        </span>
      </div>

      {coachCard}

      {isDemo ? null : (
        <CoolingTablePanel
          spec={spec}
          state={activeState}
          examMode={isExam}
          disabled={submittedResult !== null}
          submitted={submittedResult !== null}
          activeReadings={activeReadings}
          formulaChecks={formulaChecks}
          onFormulaToggle={(key, checked) => {
            if (isDemo || submittedResult) return;
            setFormulaChecks((prev) => ({ ...prev, [key]: checked }));
          }}
          timeInput={timeInput}
          onTimeInputChange={(value) => {
            if (submittedResult) return;
            setTimeInput(value);
          }}
          tempInput={tempInput}
          onTempInputChange={(value) => {
            if (submittedResult) return;
            setTempInput(value);
          }}
          excessInput={excessInput}
          onExcessInputChange={(value) => {
            if (submittedResult) return;
            setExcessInput(value);
          }}
          onLogReading={() => runAction('log-reading', 'calorimeter', null)}
          typedRows={typedRows}
          kInput={kInput}
          onKInputChange={(value) => {
            if (submittedResult) return;
            setKInput(value);
          }}
          kHint={kHint}
          onCheckK={handleCheckK}
          vivaPrompt={vivaPrompt}
          vivaSelectedIndex={vivaSelectedIndex}
          onVivaSelect={(index) => {
            if (submittedResult) return;
            setVivaSelectedIndex(index);
          }}
          readiness={submittedResult ? submittedResult.readiness : liveReadiness}
          onSubmit={handleSubmitAttempt}
          highlightSubmit={!isExam && activeReadings.length === 6}
        />
      )}

      {submittedReveal}
    </div>
  );
}

/** Keyed wrapper so mode / seed / New Attempt resets every piece of state atomically. */
export default function CoolingLabTable(props: ApparatusContract) {
  return (
    <CoolingLabTableInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { CoolingLabTable };
