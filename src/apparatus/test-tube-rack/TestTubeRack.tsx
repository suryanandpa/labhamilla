import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx, type SfxName } from '@/utils/sfx';
import { AnalysisForm } from './AnalysisForm';
import { TestTubeRackSvg } from './TestTubeRackSvg';
import { LEARN_SALT, SALT_PALETTE, preliminaryAppearanceFor, type SaltSpec } from './engine';
import {
  getTestTubeRackPreset,
  type RackDemoFrame,
  type RackLabPreset,
} from './saltAnalysisPresets';
import {
  getRackLabWiring,
  type RackAttemptInput,
  type RackReadinessItem,
  type RackReveal,
  type RackWiringRow,
} from './rackLabWiring';
import type { SaltVivaPrompt } from './engine';

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;

interface TrackedRow extends RackWiringRow {
  recordId: string;
}

interface StationSelection {
  observation: string | null;
  inference: string | null;
}

const EMPTY_SELECTION: StationSelection = { observation: null, inference: null };
const DEFAULT_SAMPLE_SLOTS = [{ id: 'default', label: 'Given sample' }];

/** Sample slots for the active lab (salt has a single implicit slot). */
function sampleSlotsFor(preset: RackLabPreset): readonly { id: string; label: string }[] {
  return 'sampleSlots' in preset ? preset.sampleSlots : DEFAULT_SAMPLE_SLOTS;
}

/** Catalog-verbatim station label from the active preset. */
function stationLabelFor(preset: RackLabPreset, stationId: string): string {
  return preset.stations.find((station) => station.id === stationId)?.label ?? '';
}

function sfxForStation(stationId: string): SfxName {
  if (
    stationId === 'ttr-stn-conc-h2so4' ||
    stationId === 'ttr-stn-zero-group' ||
    stationId === 'ttr-stn-group-3' ||
    stationId === 'ttr-stn-group-6' ||
    stationId === 'ttr-org-stn-isocyanide' ||
    stationId === 'ttr-org-stn-fehling' ||
    stationId === 'ttr-urn-stn-heat-coagulation'
  ) {
    return 'sizzle-warn';
  }
  if (
    stationId === 'ttr-stn-group-2' ||
    stationId === 'ttr-stn-group-4' ||
    stationId === 'ttr-stn-lime-water' ||
    stationId === 'ttr-org-stn-litmus-nahco3' ||
    stationId === 'ttr-bio-stn-benedict' ||
    stationId === 'ttr-urn-stn-benedict'
  ) {
    return 'pop-bubble';
  }
  return 'water-plop';
}

function TestTubeRackInner({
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
  const preset = useMemo(() => getTestTubeRackPreset(labId), [labId]);
  const wiring = useMemo(() => getRackLabWiring(labId), [labId]);
  const sampleSlots = useMemo(() => sampleSlotsFor(preset), [preset]);
  const coachSteps = useMemo(() => preset.coachSteps, [preset]);
  const demoFrames = useMemo(() => preset.demoFrames as readonly RackDemoFrame[], [preset]);
  const conclusionMenus = useMemo(() => wiring.conclusions(preset), [wiring, preset]);
  const stages = wiring.stages;

  const spec = useMemo(() => wiring.generateSpec(seed, mode), [wiring, seed, mode]);
  const vivaPrompt = useMemo(() => wiring.pickViva(seed, mode), [wiring, seed, mode]);

  const coach = useCoachEngine({
    steps: coachSteps,
    mode,
    playSound: !isExam,
  });

  /* ------------------------------ Bench state --------------------------- */
  const [solutionPrepared, setSolutionPrepared] = useState(false);
  const [performed, setPerformed] = useState<Record<string, boolean>>({});
  const [activeStationId, setActiveStationId] = useState<string>(preset.stations[0].id);
  const [activeSampleId, setActiveSampleId] = useState<string>(sampleSlots[0].id);
  const [selections, setSelections] = useState<Record<string, StationSelection>>({});
  const [trackedRows, setTrackedRows] = useState<TrackedRow[]>([]);
  const [logFeedback, setLogFeedback] = useState<Feedback>(null);

  /* ------------------------------ Conclusion ---------------------------- */
  const [conclusionValues, setConclusionValues] = useState<Record<string, string | null>>({});
  const [formulaInput, setFormulaInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly RackReadinessItem[];
    reveal: RackReveal;
    vivaPrompt: SaltVivaPrompt;
  } | null>(null);

  const rowCounterRef = useRef(1);
  const setupAnnouncedRef = useRef(false);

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

  /* ---------------------- Derived state (no truth gating) --------------- */
  const activeTrackedRows = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((row) => row.id));
    return trackedRows.filter((row) => activeIds.has(row.recordId));
  }, [trackedRows, sessionReadings]);

  const wiringRows = useMemo<RackWiringRow[]>(
    () =>
      activeTrackedRows.map((row) => ({
        stationId: row.stationId,
        sampleId: row.sampleId,
        observation: row.observation,
        inference: row.inference,
      })),
    [activeTrackedRows],
  );

  const latestByStation = useMemo(() => {
    const latest = new Map<string, TrackedRow>();
    for (const row of activeTrackedRows) latest.set(row.stationId, row);
    return latest;
  }, [activeTrackedRows]);

  const latestByKey = useMemo(() => {
    const latest = new Map<string, TrackedRow>();
    for (const row of activeTrackedRows) latest.set(row.stationId + ':' + row.sampleId, row);
    return latest;
  }, [activeTrackedRows]);

  const stationUnlocked = useMemo(
    () => wiring.computeStationUnlocked(preset, solutionPrepared, wiringRows),
    [wiring, preset, solutionPrepared, wiringRows],
  );

  const stationLogged = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const station of preset.stations) map[station.id] = latestByStation.has(station.id);
    return map;
  }, [preset, latestByStation]);

  const activeStation = preset.stations.find((station) => station.id === activeStationId) ?? preset.stations[0];
  const activeSample = sampleSlots.find((slot) => slot.id === activeSampleId) ?? sampleSlots[0];
  const activeKey = activeStation.id + ':' + activeSample.id;
  const activePerformed = Boolean(performed[activeKey]);
  const activeSelection = selections[activeKey] ?? EMPTY_SELECTION;
  const activeLatestRow = latestByKey.get(activeKey);
  const activeOutcome = activePerformed
    ? wiring.observationFor(spec, activeStation.id, activeSample.id)
    : null;

  const canLog =
    activePerformed &&
    activeSelection.observation !== null &&
    activeSelection.inference !== null &&
    (!activeLatestRow ||
      activeLatestRow.observation !== activeSelection.observation ||
      activeLatestRow.inference !== activeSelection.inference);

  const attemptInput = useMemo<RackAttemptInput>(
    () => ({
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
      rows: wiringRows,
      conclusions: conclusionValues,
      formulaInput,
    }),
    [vivaSelectedIndex, vivaPrompt, wiringRows, conclusionValues, formulaInput],
  );

  const liveReadiness = useMemo(
    () => wiring.buildReadiness(attemptInput, spec),
    [wiring, attemptInput, spec],
  );

  /* ------------------------------ Handlers ------------------------------ */

  const handleSelectStation = (stationId: string) => {
    if (isDemo) return;
    if (!stationUnlocked[stationId]) return;
    setActiveStationId(stationId);
    setLogFeedback(null);
    playSfx('tactile-clack');
  };

  const handleSelectSample = (sampleId: string) => {
    if (isDemo) return;
    setActiveSampleId(sampleId);
    setLogFeedback(null);
    playSfx('tactile-clack');
  };

  const handlePerformActiveStation = () => {
    if (isDemo || submittedResult) return;
    if (performed[activeKey]) return;
    const isSetupStation = activeStation.id === preset.stations[0].id;
    setPerformed((prev) => ({ ...prev, [activeKey]: true }));
    if (isSetupStation) {
      if (!solutionPrepared) {
        setSolutionPrepared(true);
        playSfx('water-plop');
        onActionEvent('setup_complete');
        onCoachEvent('setup_complete');
        if (!setupAnnouncedRef.current) {
          setupAnnouncedRef.current = true;
          if (!isExam) coach.reportAction('setup_complete');
        }
      } else {
        playSfx('water-plop');
      }
      setLogFeedback(
        isExam
          ? { tone: 'ok', text: wiring.setupFeedback.exam }
          : { tone: 'ok', text: wiring.setupFeedback.guided },
      );
      return;
    }
    playSfx(sfxForStation(activeStation.id));
    setLogFeedback(
      isExam
        ? { tone: 'ok', text: 'Test complete.' }
        : { tone: 'ok', text: 'Test complete — read the observation on the bench and record the row.' },
    );
  };

  const handleObservationChange = (value: string) => {
    if (isDemo || submittedResult) return;
    setSelections((prev) => ({
      ...prev,
      [activeKey]: { ...(prev[activeKey] ?? EMPTY_SELECTION), observation: value },
    }));
  };

  const handleInferenceChange = (value: string) => {
    if (isDemo || submittedResult) return;
    setSelections((prev) => ({
      ...prev,
      [activeKey]: { ...(prev[activeKey] ?? EMPTY_SELECTION), inference: value },
    }));
  };

  const handleConclusionChange = (menuId: string, value: string) => {
    if (isDemo || submittedResult) return;
    setConclusionValues((prev) => ({ ...prev, [menuId]: value }));
  };

  const handleLogStation = () => {
    if (isDemo || submittedResult) return;
    const observation = activeSelection.observation;
    const inference = activeSelection.inference;
    if (!activePerformed || observation === null || inference === null) {
      playSfx('alla-thud');
      setLogFeedback({ tone: 'bad', text: 'Perform the test, then choose both an observation and an inference.' });
      return;
    }
    if (!canLog) return;

    const timestamp = Date.now();
    const rowSerial = rowCounterRef.current;
    rowCounterRef.current += 1;
    const label = stationLabelFor(preset, activeStation.id);
    const values: Record<string, string> = {};
    for (const key of preset.observationKeys) {
      if (key === 'sample') values[key] = activeSample.label;
      else if (key === 'test') values[key] = label;
      else if (key === 'reagent') values[key] = activeStation.reagent ?? '';
      else if (key === 'observation') values[key] = observation;
      else if (key === 'inference') values[key] = inference;
    }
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
      ...activeTrackedRows,
      {
        recordId: record.id,
        stationId: activeStation.id,
        sampleId: activeSample.id,
        observation,
        inference,
      },
    ];
    setTrackedRows(nextRows);

    const observationMatches =
      observation === wiring.observationFor(spec, activeStation.id, activeSample.id);
    if (isExam) {
      playSfx('pop-bubble');
      setLogFeedback({ tone: 'ok', text: 'Row logged.' });
    } else {
      coach.reportReadings(nextRows.length);
      if (!observationMatches) {
        playSfx('alla-thud');
        coach.reportMistake('wrong_reading');
        setLogFeedback({
          tone: 'bad',
          text: 'That observation does not match the bench output — check the observation menu again.',
        });
      } else {
        playSfx('ding-sparkle');
        setLogFeedback({ tone: 'ok', text: 'Row recorded: ' + label + '.' });
      }
    }

    // Auto-advance to the next unlocked, not-yet-logged station in bench order.
    const nextLatest = new Map<string, TrackedRow>();
    for (const row of nextRows) nextLatest.set(row.stationId, row);
    const nextWiringRows: RackWiringRow[] = nextRows.map((row) => ({
      stationId: row.stationId,
      sampleId: row.sampleId,
      observation: row.observation,
      inference: row.inference,
    }));
    const nextUnlocked = wiring.computeStationUnlocked(preset, solutionPrepared, nextWiringRows);
    const nextStation = preset.stations.find(
      (station) => nextUnlocked[station.id] && !nextLatest.has(station.id),
    );
    if (nextStation) {
      setActiveStationId(nextStation.id);
    }
  };

  const handleSubmitAttempt = () => {
    if (isDemo || submittedResult) return;
    const gradeInput = attemptInput;
    const graded = wiring.grade(gradeInput, spec);
    const readiness = wiring.buildReadiness(gradeInput, spec);
    const reveal = wiring.reveal(spec);
    const meta = wiring.buildSubmitMeta(gradeInput, spec, seed);
    setSubmittedResult({ breakdown: graded.breakdown, readiness, reveal, vivaPrompt });
    onSubmitAttempt({
      breakdown: graded.breakdown,
      imperfectionsOn: imperfections.reactionDelay,
      notes: graded.notes,
      meta,
    });
    playSfx('ding-sparkle');
  };

  /* ------------------------------- Watch How ----------------------------- */
  const demoObservation = isDemo
    ? wiring.observationFor(spec, demoFrame.stationId, demoFrame.sampleId ?? sampleSlots[0].id)
    : null;
  const learnCopperSalt =
    wiring.labId === 'che-04-salt-analysis' &&
    preliminaryAppearanceFor(LEARN_SALT).startsWith('Pale-blue');

  if (isDemo) {
    return (
      <div className="flex flex-col gap-4" data-ttr-bench-apparatus="true" data-demo-mode="true">
        <div
          id="ttr-bench-svg"
          data-ttr-bench-svg="true"
          className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4"
        >
          <TestTubeRackSvg
            activeStationId={demoFrame.stationId}
            performed
            observation={demoObservation}
            solutionPrepared={demoFrame.solutionReady}
            saltSolidHex={
              demoFrame.solutionReady && learnCopperSalt
                ? SALT_PALETTE.paleBlueSolid
                : SALT_PALETTE.card
            }
            examMode={false}
            className="pointer-events-none block h-auto w-full select-none"
            bottleRows={preset.ui.bottleRows}
            givenBottleLabel={wiring.givenBottleLabel}
          />
        </div>
        <section
          aria-label="Logged rows in the walkthrough"
          className="comic-card-soft flex flex-col gap-2 p-3.5"
        >
          <h3 className="font-display text-sm font-bold text-ink">Logged Rows — Worked Walkthrough</h3>
          <ul className="flex flex-col gap-1.5">
            {demoFrame.loggedRows.map((row, index) => {
              const sampleLabel = row.sampleId
                ? sampleSlots.find((slot) => slot.id === row.sampleId)?.label ?? ''
                : '';
              return (
                <li
                  key={row.stationId + '-' + index}
                  className="rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold leading-relaxed text-ink"
                >
                  {sampleLabel ? <span className="font-bold">{sampleLabel} · </span> : null}
                  <span className="font-bold">{stationLabelFor(preset, row.stationId)}</span>:{' '}
                  {row.observation} → {row.inference}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    );
  }

  /* ------------------------------ Live bench ----------------------------- */
  const stage = stages.derive({ setupDone: solutionPrepared, rows: wiringRows });
  const stageIndex = stages.order.indexOf(stage);

  const copperSalt =
    wiring.labId === 'che-04-salt-analysis' &&
    preliminaryAppearanceFor(spec as SaltSpec).startsWith('Pale-blue');
  const saltSolidHex =
    solutionPrepared && copperSalt ? SALT_PALETTE.paleBlueSolid : SALT_PALETTE.card;

  const stageRail = (
    <section
      id="ttr-results"
      aria-label="Bench stages"
      className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <ol id="ttr-stage-rail" className="flex flex-wrap items-center gap-1.5">
        {stages.order.map((key, index) => {
          const done = index < stageIndex;
          const current = index === stageIndex;
          return (
            <li key={key}>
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
                {stages.labels[key]}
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

  const submittedReveal = submittedResult ? (
    <section
      id="ttr-reveal-card"
      aria-label={submittedResult.reveal.ariaLabel}
      className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <h3 className="font-display text-base font-bold text-ink">{submittedResult.reveal.title}</h3>
      {submittedResult.reveal.lines.map((line) => (
        <p key={line} className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
          {line}
        </p>
      ))}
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
      <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
        <strong className="text-ink">Viva:</strong> {submittedResult.vivaPrompt.explanation}
      </p>
    </section>
  ) : null;

  return (
    <div className="flex flex-col gap-4" data-ttr-bench-apparatus="true" data-analysis-stage={stage}>
      {stageRail}

      <div
        id="ttr-bench-svg"
        data-ttr-bench-svg="true"
        className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4"
      >
        <TestTubeRackSvg
          activeStationId={activeStation.id}
          performed={activePerformed}
          observation={activeOutcome}
          solutionPrepared={solutionPrepared}
          saltSolidHex={saltSolidHex}
          examMode={isExam}
          className="block h-auto w-full"
          bottleRows={preset.ui.bottleRows}
          givenBottleLabel={wiring.givenBottleLabel}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="accent" mono>
              {preset.ui.benchBadge ?? 'Salt analysis'}
            </Badge>
            {solutionPrepared ? (
              <Badge tone="neutral" mono>
                {preset.ui.solutionReadyLabel}
              </Badge>
            ) : null}
            <span className="mono-num text-xs font-bold text-ink-2">
              Attempt {formatAttemptId(seed)}
            </span>
          </div>
          <span className="text-xs font-semibold text-ink-2">
            {wiringRows.length} row{wiringRows.length === 1 ? '' : 's'} recorded
          </span>
        </div>
      </div>

      <AnalysisForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        activeStationId={activeStation.id}
        sampleSlots={sampleSlots}
        activeSampleId={activeSample.id}
        onSelectSample={handleSelectSample}
        onSelectStation={handleSelectStation}
        stationUnlocked={stationUnlocked}
        stationPerformed={performed}
        stationLogged={stationLogged}
        activeOutcome={activeOutcome}
        observationChoice={activeSelection.observation}
        inferenceChoice={activeSelection.inference}
        onObservationChange={handleObservationChange}
        onInferenceChange={handleInferenceChange}
        onLogStation={handleLogStation}
        canLog={canLog}
        rowAlreadyLogged={Boolean(activeLatestRow)}
        logFeedback={logFeedback}
        onPerformActiveStation={handlePerformActiveStation}
        solutionPrepared={solutionPrepared}
        conclusionMenus={conclusionMenus}
        conclusionValues={conclusionValues}
        onConclusionChange={handleConclusionChange}
        formulaCopy={wiring.formulaInput}
        formulaInput={formulaInput}
        onFormulaInputChange={setFormulaInput}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        vivaBadge={wiring.vivaBadge}
        vivaFootnote={wiring.vivaFootnote}
        readiness={submittedResult ? submittedResult.readiness : liveReadiness}
        submitted={submittedResult !== null}
        onSubmit={handleSubmitAttempt}
        highlightSubmit={!isExam && wiring.isSubmitHighlighted(attemptInput)}
      />

      {submittedReveal}
    </div>
  );
}

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export default function TestTubeRack(props: ApparatusContract) {
  return (
    <TestTubeRackInner
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
    />
  );
}

export { TestTubeRack };
