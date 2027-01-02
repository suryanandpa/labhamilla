import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, RotateCcw, Timer } from 'lucide-react';
import { hasApparatus } from '@/apparatus/registry';
import { useObservationTable } from '@/apparatus/shared/useObservationTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { tabId, tabPanelId } from '@/components/ui/Tabs';
import { WORKSPACE_COPY } from '@/content/copy';
import type {
  ApparatusActionEvent,
  AttemptSubmission,
  AutoDemoState,
  CoachEvent,
  ExamMode,
  LabDefinition,
  ObservationRecord,
  ReadingValue,
  SubjectCatalog,
} from '@/types';
import { cn } from '@/utils/cn';
import { buildExamErrorIssueUrl } from '@/utils/githubIssue';
import { formatAttemptId, rollExamSeed } from '@/utils/seededRandom';
import { LandscapeLabStage } from './LandscapeLabStage';
import { ObservationsPanel } from './ObservationsPanel';
import { RecordPanel } from './RecordPanel';
import { SimulatorPanel } from './SimulatorPanel';
import { VideoPanel } from './VideoPanel';
import { VivaDebuggerPanel } from './VivaDebuggerPanel';
import type { WorkspaceTabId } from './types';

const TABS_ID_BASE = 'lab-tabs';
const COPY = WORKSPACE_COPY;

/** Only the active non-bench tab renders; the bench panel stays mounted behind the drawer. */
export function simulatorPanelHidden(activeTab: WorkspaceTabId): boolean {
  return activeTab !== 'simulator';
}

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

/**
 * Universal Lab Workspace, v2 fullscreen stage: the landscape-first stage wraps the bench,
 * top controls, drawers and Watch How strip. Strict Exam Test guard: no viva / fault markup
 * is rendered while mode === 'exam', and hints are paused.
 */
export function LabWorkspace({ lab, catalog }: { lab: LabDefinition; catalog: SubjectCatalog }) {
  const [mode, setMode] = useState<ExamMode>('learn');
  const [tab, setTab] = useState<WorkspaceTabId>('simulator');
  const [seed, setSeed] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [guidedStep, setGuidedStep] = useState(0);
  const [demoStep, setDemoStep] = useState(0);
  // Watch How state reported by the live apparatus (frame count, captions, current frame).
  const [autoDemoState, setAutoDemoState] = useState<AutoDemoState | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [submission, setSubmission] = useState<AttemptSubmission | null>(null);
  const [lastCoachEvent, setLastCoachEvent] = useState<CoachEvent | null>(null);

  const observations = useObservationTable({ labId: lab.id });
  const isLiveApparatus = hasApparatus(lab.apparatusId);

  const isExam = mode === 'exam';

  // Exam timer: ticks once per second only while Exam Test is active.
  useEffect(() => {
    if (!isExam) return;
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isExam]);

  const handleModeChange = (next: ExamMode) => {
    if (next === mode) return;
    if (next === 'exam') {
      setSeed(rollExamSeed());
      setElapsed(0);
    }
    setSubmission(null);
    setLastCoachEvent(null);
    setGuidedStep(0);
    setDemoStep(0);
    setAutoDemoState(null);
    setMode(next);
  };

  const handleNewAttempt = () => {
    setSeed(rollExamSeed());
    setElapsed(0);
    setSubmission(null);
    setLastCoachEvent(null);
    setDemoStep(0);
    setAutoDemoState(null);
    observations.reset();
    setResetSignal((count) => count + 1);
  };

  const handleRecordReading = useCallback(
    (reading: ObservationRecord) => {
      observations.addReading(reading);
    },
    [observations],
  );

  const handleAddDraftRow = useCallback(
    (values: Record<string, ReadingValue>) => {
      observations.pushValues(values);
    },
    [observations],
  );

  const handleSubmitAttempt = useCallback((nextSubmission: AttemptSubmission) => {
    setSubmission(nextSubmission);
  }, []);

  const handleCoachEvent = useCallback(
    (event: CoachEvent) => {
      if (isExam) return;
      setLastCoachEvent(event);
    },
    [isExam],
  );

  const handleActionEvent = useCallback(
    (event: ApparatusActionEvent) => {
      if (event === 'reset') {
        observations.reset();
        setSubmission(null);
      }
    },
    [observations],
  );

  const handleAutoDemoStateChange = useCallback((state: AutoDemoState) => {
    setAutoDemoState(state);
    setDemoStep(state.stepIndex);
  }, []);

  const switchToLearn = useCallback(() => {
    setGuidedStep(0);
    setDemoStep(0);
    setAutoDemoState(null);
    setSubmission(null);
    setMode('learn');
  }, []);
  const jumpToTab = useCallback((next: WorkspaceTabId) => setTab(next), []);
  const jumpToBench = useCallback(() => setTab('simulator'), []);

  const reportUrl = buildExamErrorIssueUrl({
    labId: lab.id,
    labTitle: lab.title,
    subject: catalog.subject,
    mode,
  });

  const preGate =
    lab.principleAndFormula.requiresPreGate === true && catalog.rubric.preGateMarks !== null;

  const guidedSteps = lab.recordBlueprint.procedure;
  const clueText = lab.recordBlueprint.formulas[0] ?? lab.recordBlueprint.principle;

  // Watch How single source of truth: once a live apparatus reports autoDemoState, the
  // AutoDemoBar + CoachBar read the apparatus's own frame count and captions (e.g. 6 frames),
  // and Prev / Next drive demoStep, which the apparatus turns into its bench frame.
  const watchIndex = autoDemoState
    ? Math.min(Math.max(0, autoDemoState.stepIndex), Math.max(1, autoDemoState.totalSteps) - 1)
    : demoStep;
  const watchSteps = useMemo(() => {
    if (mode !== 'auto-demo' || !autoDemoState) return [];
    const total = Math.max(1, autoDemoState.totalSteps);
    const steps = new Array<string>(total).fill('');
    steps[watchIndex] = autoDemoState.caption;
    return steps;
  }, [mode, autoDemoState, watchIndex]);

  const examControls = (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className="ms-auto inline-flex items-center gap-1.5">
          <span className="micro-label">{COPY.exam.attempt}</span>
          <code className="mono-num rounded-full border-2 border-rim bg-card px-2 py-0.5 text-xs font-semibold text-ink">
            {formatAttemptId(seed)}
          </code>
        </span>
        <Button variant="secondary" size="sm" onClick={handleNewAttempt}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {COPY.exam.newAttempt}
        </Button>
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-2">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
        <span>
          <strong className="font-bold text-ink">{COPY.exam.hintsHidden}.</strong>{' '}
          {COPY.exam.hintsHiddenText} {COPY.exam.seedNote}
        </span>
      </p>

      {preGate ? (
        <div className="rounded-btn border-2 border-line-strong bg-subtle px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warn">
              <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {COPY.exam.preGateLabel}
            </Badge>
            <Badge tone="outline" mono>
              {catalog.rubric.preGateMarks ?? 0} {COPY.exam.preGateMarks}
            </Badge>
          </div>
          <p className="mt-2 max-w-[80ch] text-xs leading-relaxed text-ink-2">
            {COPY.exam.preGateText}
          </p>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-ink-3">{COPY.exam.noGate}</p>
      )}
    </div>
  );

  return (
    <div
      data-subject={catalog.subject}
      data-last-coach-event={isExam ? undefined : (lastCoachEvent ?? undefined)}
      className="min-w-0"
    >
      <LandscapeLabStage
        lab={lab}
        catalog={catalog}
        mode={mode}
        onModeChange={handleModeChange}
        tab={tab}
        onTabChange={setTab}
        observationCount={observations.rows.length}
        guidedSteps={guidedSteps}
        guidedStep={guidedStep}
        onGuidedStepChange={setGuidedStep}
        showStepCounter={!isLiveApparatus}
        clue={clueText}
        watchSteps={watchSteps}
        watchIndex={watchIndex}
        onWatchIndexChange={setDemoStep}
        elapsedLabel={formatElapsed(elapsed)}
        seedLabel={isExam ? formatAttemptId(seed) : COPY.header.detailsSeedClean}
        onNewAttempt={handleNewAttempt}
        examControls={isExam ? examControls : undefined}
        reportUrl={reportUrl}
        idBase={TABS_ID_BASE}
        drawerContent={
          simulatorPanelHidden(tab) ? (
            <>
              {tab === 'observations' ? (
                <ObservationsPanel
                  lab={lab}
                  isLive={isLiveApparatus}
                  sessionReadings={observations.rows}
                  onAddReading={isLiveApparatus ? handleAddDraftRow : undefined}
                  onDeleteReading={observations.deleteReading}
                  onClearReadings={observations.clearReadings}
                  onJumpToBench={jumpToBench}
                />
              ) : null}
              {tab === 'record' ? (
                <RecordPanel
                  lab={lab}
                  catalog={catalog}
                  sessionReadings={observations.rows}
                />
              ) : null}
              {tab === 'viva' ? (
                <VivaDebuggerPanel lab={lab} mode={mode} onSwitchToLearn={switchToLearn} />
              ) : null}
              {tab === 'video' ? <VideoPanel lab={lab} /> : null}
            </>
          ) : undefined
        }
      >
        {/* The bench stays mounted (inert behind drawers) so bench state and dimmed backdrop survive. */}
        <div
          role={tab === 'simulator' ? 'tabpanel' : undefined}
          id={tabPanelId(TABS_ID_BASE, 'simulator')}
          aria-labelledby={tab === 'simulator' ? tabId(TABS_ID_BASE, 'simulator') : undefined}
          tabIndex={tab === 'simulator' ? 0 : -1}
          inert={simulatorPanelHidden(tab) || undefined}
          aria-hidden={simulatorPanelHidden(tab) || undefined}
          className={cn('min-w-0 rounded-card', simulatorPanelHidden(tab) && 'pointer-events-none')}
        >
          <SimulatorPanel
            hideHeading
            lab={lab}
            mode={mode}
            seed={seed}
            sessionReadings={observations.rows}
            onRecordReading={handleRecordReading}
            onDeleteReading={observations.deleteReading}
            onClearReadings={observations.clearReadings}
            onSubmitAttempt={handleSubmitAttempt}
            onCoachEvent={handleCoachEvent}
            onActionEvent={handleActionEvent}
            onAutoDemoStateChange={handleAutoDemoStateChange}
            demoStepIndex={mode === 'auto-demo' ? demoStep : undefined}
            resetSignal={resetSignal}
            submission={submission}
            onNewAttempt={handleNewAttempt}
            onJump={jumpToTab}
          />
        </div>
      </LandscapeLabStage>
    </div>
  );
}
