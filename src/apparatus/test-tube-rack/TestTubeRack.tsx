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
import {
  ANALYSIS_STAGE_LABELS,
  ANALYSIS_STAGE_ORDER,
  deriveAnalysisStage,
} from './analysisStage';
import {
  ANION_LABELS,
  ANION_STATION_IDS,
  CATION_GROUP_OF,
  CATION_LABELS,
  CATION_WALK_STATION_IDS,
  LEARN_SALT,
  SALT_PALETTE,
  buildSaltReadinessChecklist,
  confirmatoryForAnion,
  confirmatoryForCation,
  generateSaltSpec,
  gradeSaltAttempt,
  isPositiveCationInference,
  pickSaltViva,
  preliminaryAppearanceFor,
  stationInferenceFor,
  stationLabel,
  stationObservationFor,
  type SaltGradeInput,
  type SaltReadinessItem,
  type SaltSpec,
  type SaltStationId,
  type SaltVivaPrompt,
  type StationLogRow,
} from './engine';
import { getTestTubeRackPreset, type SaltAnalysisPreset } from './saltAnalysisPresets';

type Feedback = { tone: 'ok' | 'bad'; text: string } | null;

interface TrackedStationRow {
  recordId: string;
  stationId: SaltStationId;
  observation: string;
  inference: string;
}

interface StationSelection {
  observation: string | null;
  inference: string | null;
}

const PRELIMINARY_ID: SaltStationId = 'ttr-stn-preliminary';
const ANION_CONFIRM_ID: SaltStationId = 'ttr-stn-anion-confirm';
const CATION_CONFIRM_ID: SaltStationId = 'ttr-stn-cation-confirm';
const EMPTY_SELECTION: StationSelection = { observation: null, inference: null };

function buildLatestMap(rows: readonly TrackedStationRow[]): Map<string, TrackedStationRow> {
  const latest = new Map<string, TrackedStationRow>();
  for (const row of rows) latest.set(row.stationId, row);
  return latest;
}

/**
 * Station unlock map, derived ONLY from the student's own recorded rows and the
 * solution-prep state (never from the seeded truth): anion stations unlock once the
 * solution is ready; cation stations unlock in classic order from the recorded rows.
 */
function computeStationUnlocked(
  preset: SaltAnalysisPreset,
  solutionPrepared: boolean,
  latest: ReadonlyMap<string, TrackedStationRow>,
): Record<string, boolean> {
  const anionConfirmRecorded = latest.has(ANION_CONFIRM_ID);
  let nextWalk: SaltStationId | null = null;
  let hit = false;
  for (const stationId of CATION_WALK_STATION_IDS) {
    const row = latest.get(stationId);
    if (!row) {
      nextWalk = stationId;
      break;
    }
    if (isPositiveCationInference(row.inference)) {
      hit = true;
      break;
    }
  }
  const confirmUnlocked = hit || nextWalk === null;
  const unlocked: Record<string, boolean> = {};
  for (const station of preset.stations) {
    if (station.id === PRELIMINARY_ID) unlocked[station.id] = true;
    else if ((ANION_STATION_IDS as readonly string[]).includes(station.id)) {
      unlocked[station.id] = solutionPrepared;
    } else if (station.id === 'ttr-stn-zero-group') unlocked[station.id] = anionConfirmRecorded;
    else if (station.id === CATION_CONFIRM_ID) unlocked[station.id] = anionConfirmRecorded && confirmUnlocked;
    else unlocked[station.id] = anionConfirmRecorded && nextWalk === station.id;
  }
  return unlocked;
}

function sfxForStation(stationId: string): SfxName {
  if (
    stationId === 'ttr-stn-conc-h2so4' ||
    stationId === 'ttr-stn-zero-group' ||
    stationId === 'ttr-stn-group-3' ||
    stationId === 'ttr-stn-group-6'
  ) {
    return 'sizzle-warn';
  }
  if (
    stationId === 'ttr-stn-group-2' ||
    stationId === 'ttr-stn-group-4' ||
    stationId === 'ttr-stn-lime-water'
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
  const coachSteps = useMemo(() => preset.coachSteps, [preset]);
  const demoFrames = useMemo(() => preset.demoFrames, [preset]);

  const spec = useMemo(() => generateSaltSpec(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickSaltViva(seed, mode), [seed, mode]);

  const coach = useCoachEngine({
    steps: coachSteps,
    mode,
    playSound: !isExam,
  });

  /* ------------------------------ Bench state --------------------------- */
  const [solutionPrepared, setSolutionPrepared] = useState(false);
  const [performed, setPerformed] = useState<Partial<Record<SaltStationId, boolean>>>({});
  const [activeStationId, setActiveStationId] = useState<SaltStationId>(PRELIMINARY_ID);
  const [selections, setSelections] = useState<Partial<Record<SaltStationId, StationSelection>>>({});
  const [trackedRows, setTrackedRows] = useState<TrackedStationRow[]>([]);
  const [logFeedback, setLogFeedback] = useState<Feedback>(null);

  /* ------------------------------ Conclusion ---------------------------- */
  const [conclusionAnion, setConclusionAnion] = useState<string | null>(null);
  const [conclusionCation, setConclusionCation] = useState<string | null>(null);
  const [formulaInput, setFormulaInput] = useState('');
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    breakdown: RubricBreakdown;
    readiness: readonly SaltReadinessItem[];
    spec: SaltSpec;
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

  const latestByStation = useMemo(() => buildLatestMap(activeTrackedRows), [activeTrackedRows]);

  const stationLogRows = useMemo<StationLogRow[]>(
    () =>
      activeTrackedRows.map((row) => ({
        stationId: row.stationId,
        observation: row.observation,
        inference: row.inference,
      })),
    [activeTrackedRows],
  );

  const anionConfirmRecorded = latestByStation.has(ANION_CONFIRM_ID);
  const cationConfirmRecorded = latestByStation.has(CATION_CONFIRM_ID);

  const stationUnlocked = useMemo(
    () => computeStationUnlocked(preset, solutionPrepared, latestByStation),
    [preset, solutionPrepared, latestByStation],
  );

  const stationPerformed = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(performed)) map[key] = Boolean(value);
    return map;
  }, [performed]);

  const stationLogged = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const station of preset.stations) map[station.id] = latestByStation.has(station.id);
    return map;
  }, [preset, latestByStation]);

  const activeStation = preset.stations.find((station) => station.id === activeStationId) ?? preset.stations[0];
  const activePerformed = Boolean(performed[activeStation.id]);
  const activeSelection = selections[activeStation.id] ?? EMPTY_SELECTION;
  const activeLatestRow = latestByStation.get(activeStation.id);
  const activeOutcome = activePerformed ? stationObservationFor(spec, activeStation.id) : null;

  const canLog =
    activePerformed &&
    activeSelection.observation !== null &&
    activeSelection.inference !== null &&
    (!activeLatestRow ||
      activeLatestRow.observation !== activeSelection.observation ||
      activeLatestRow.inference !== activeSelection.inference);

  const currentGradeInput = useMemo<SaltGradeInput>(() => {
    const preliminaryRow = latestByStation.get(PRELIMINARY_ID);
    const anionConfirmRow = latestByStation.get(ANION_CONFIRM_ID);
    const cationConfirmRow = latestByStation.get(CATION_CONFIRM_ID);
    const hitGroup = CATION_GROUP_OF[spec.cation];
    const requiredWalk = CATION_WALK_STATION_IDS.slice(0, hitGroup + 1);
    const cationWalkComplete = requiredWalk.every((stationId) => latestByStation.has(stationId));
    return {
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
      preliminaryRecorded: Boolean(preliminaryRow),
      anionSelection: conclusionAnion,
      anionConfirmRecorded: Boolean(anionConfirmRow),
      anionInferenceMatches: Boolean(
        anionConfirmRow && anionConfirmRow.inference === stationInferenceFor(spec, ANION_CONFIRM_ID),
      ),
      cationWalkComplete,
      cationSelection: conclusionCation,
      cationConfirmRecorded: Boolean(cationConfirmRow),
      cationInferenceMatches: Boolean(
        cationConfirmRow && cationConfirmRow.inference === stationInferenceFor(spec, CATION_CONFIRM_ID),
      ),
      formulaInput,
    };
  }, [latestByStation, spec, vivaSelectedIndex, vivaPrompt, conclusionAnion, conclusionCation, formulaInput]);

  const liveReadiness = useMemo(
    () => buildSaltReadinessChecklist(currentGradeInput, spec),
    [currentGradeInput, spec],
  );

  /* ------------------------------ Handlers ------------------------------ */

  const handleSelectStation = (stationId: string) => {
    if (isDemo) return;
    if (!stationUnlocked[stationId]) return;
    setActiveStationId(stationId as SaltStationId);
    setLogFeedback(null);
    playSfx('tactile-clack');
  };

  const handlePerformActiveStation = () => {
    if (isDemo || submittedResult) return;
    if (activeStation.id === PRELIMINARY_ID) {
      if (solutionPrepared) return;
      setSolutionPrepared(true);
      setPerformed((prev) => ({ ...prev, [PRELIMINARY_ID]: true }));
      playSfx('water-plop');
      onActionEvent('setup_complete');
      onCoachEvent('setup_complete');
      if (!setupAnnouncedRef.current) {
        setupAnnouncedRef.current = true;
        if (!isExam) coach.reportAction('setup_complete');
      }
      setLogFeedback(
        isExam
          ? { tone: 'ok', text: 'Clear aqueous solution ready.' }
          : {
              tone: 'ok',
              text: 'Clear aqueous solution ready — note the appearance, then record the preliminary row.',
            },
      );
      return;
    }
    if (performed[activeStation.id]) return;
    setPerformed((prev) => ({ ...prev, [activeStation.id]: true }));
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
      [activeStation.id]: { ...(prev[activeStation.id] ?? EMPTY_SELECTION), observation: value },
    }));
  };

  const handleInferenceChange = (value: string) => {
    if (isDemo || submittedResult) return;
    setSelections((prev) => ({
      ...prev,
      [activeStation.id]: { ...(prev[activeStation.id] ?? EMPTY_SELECTION), inference: value },
    }));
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
    const label = stationLabel(activeStation.id);
    const record: ObservationRecord = {
      id: createObservationId(labId + '-salt', rowSerial, timestamp),
      labId,
      timestamp,
      values: {
        [preset.observationKeys[0]]: label,
        [preset.observationKeys[1]]: observation,
        [preset.observationKeys[2]]: inference,
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextRows: TrackedStationRow[] = [
      ...activeTrackedRows,
      { recordId: record.id, stationId: activeStation.id, observation, inference },
    ];
    setTrackedRows(nextRows);

    const observationMatches = observation === stationObservationFor(spec, activeStation.id);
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
    const nextLatest = buildLatestMap(nextRows);
    const nextUnlocked = computeStationUnlocked(preset, solutionPrepared, nextLatest);
    const nextStation = preset.stations.find(
      (station) => nextUnlocked[station.id] && !nextLatest.has(station.id),
    );
    if (nextStation) {
      setActiveStationId(nextStation.id as SaltStationId);
    }
  };

  const handleSubmitAttempt = () => {
    if (isDemo || submittedResult) return;
    const gradeInput: SaltGradeInput = {
      ...currentGradeInput,
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
      vivaAnswered: vivaSelectedIndex !== null,
      anionSelection: conclusionAnion,
      cationSelection: conclusionCation,
      formulaInput,
    };
    const breakdown = gradeSaltAttempt(gradeInput);
    const readiness = buildSaltReadinessChecklist(gradeInput, spec);
    const notes: string[] = [
      'practice-readiness-items:' +
        readiness.filter((item) => item.passed).length +
        '/' +
        readiness.length,
    ];
    setSubmittedResult({ breakdown, readiness, spec, vivaPrompt });
    onSubmitAttempt({
      breakdown,
      imperfectionsOn: imperfections.reactionDelay,
      notes,
      meta: {
        trueAnion: ANION_LABELS[spec.anion],
        trueCation: CATION_LABELS[spec.cation],
        trueFormula: spec.formula,
        trueName: spec.name,
        selectedAnion: conclusionAnion ?? '',
        selectedCation: conclusionCation ?? '',
        selectedFormula: formulaInput,
        attemptId: formatAttemptId(seed),
      },
    });
    playSfx('ding-sparkle');
  };

  /* ------------------------------- Watch How ----------------------------- */
  const demoObservation = isDemo ? stationObservationFor(LEARN_SALT, demoFrame.stationId) : null;
  const learnCopperSalt = preliminaryAppearanceFor(LEARN_SALT).startsWith('Pale-blue');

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
            saltSolidHex={demoFrame.solutionReady && learnCopperSalt ? SALT_PALETTE.paleBlueSolid : SALT_PALETTE.card}
            examMode={false}
            className="pointer-events-none block h-auto w-full select-none"
          />
        </div>
        <section
          aria-label="Logged rows in the walkthrough"
          className="comic-card-soft flex flex-col gap-2 p-3.5"
        >
          <h3 className="font-display text-sm font-bold text-ink">Logged Rows — Worked Walkthrough</h3>
          <ul className="flex flex-col gap-1.5">
            {demoFrame.loggedRows.map((row, index) => (
              <li
                key={row.stationId + '-' + index}
                className="rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold leading-relaxed text-ink"
              >
                <span className="font-bold">{stationLabel(row.stationId)}</span>: {row.observation} →{' '}
                {row.inference}
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  /* ------------------------------ Live bench ----------------------------- */
  const stage = deriveAnalysisStage({
    solutionPrepared,
    anionConfirmRecorded,
    cationConfirmRecorded,
  });
  const stageIndex = ANALYSIS_STAGE_ORDER.indexOf(stage);

  const preliminaryDone = Boolean(performed[PRELIMINARY_ID]) || solutionPrepared;
  const copperSalt = preliminaryAppearanceFor(spec).startsWith('Pale-blue');
  const saltSolidHex = preliminaryDone && copperSalt ? SALT_PALETTE.paleBlueSolid : SALT_PALETTE.card;

  const stageRail = (
    <section
      id="ttr-results"
      aria-label="Bench stages"
      className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <ol id="ttr-stage-rail" className="flex flex-wrap items-center gap-1.5">
        {ANALYSIS_STAGE_ORDER.map((key, index) => {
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
                {ANALYSIS_STAGE_LABELS[key]}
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
      aria-label="Reference salt and viva explanation"
      className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
    >
      <h3 className="font-display text-base font-bold text-ink">Reference Salt &amp; Viva Explanation</h3>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
        The given salt is <strong className="text-ink">{submittedResult.spec.name}</strong>; formula{' '}
        <strong className="mono-num text-ink">{submittedResult.spec.formula}</strong>. Anion confirmed:{' '}
        <strong className="text-ink">{ANION_LABELS[submittedResult.spec.anion]}</strong> —{' '}
        {confirmatoryForAnion(submittedResult.spec.anion)} Cation confirmed:{' '}
        <strong className="text-ink">{CATION_LABELS[submittedResult.spec.cation]}</strong> —{' '}
        {confirmatoryForCation(submittedResult.spec.cation)}
      </p>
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
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="accent" mono>
              Salt analysis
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
            {stationLogRows.length} row{stationLogRows.length === 1 ? '' : 's'} recorded
          </span>
        </div>
      </div>

      <AnalysisForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        activeStationId={activeStation.id}
        onSelectStation={handleSelectStation}
        stationUnlocked={stationUnlocked}
        stationPerformed={stationPerformed}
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
        conclusionAnion={conclusionAnion}
        conclusionCation={conclusionCation}
        onConclusionAnionChange={setConclusionAnion}
        onConclusionCationChange={setConclusionCation}
        formulaInput={formulaInput}
        onFormulaInputChange={setFormulaInput}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        readiness={submittedResult ? submittedResult.readiness : liveReadiness}
        submitted={submittedResult !== null}
        onSubmit={handleSubmitAttempt}
        highlightSubmit={!isExam && cationConfirmRecorded}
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
