import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Info,
  Lock,
  MessageCircleQuestion,
  NotebookPen,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Timer,
  TriangleAlert,
  Video,
} from 'lucide-react';
import { hasApparatus } from '@/apparatus/registry';
import { useObservationTable } from '@/apparatus/shared/useObservationTable';
import { CoachBar } from '@/components/mascot/CoachBar';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Tabs, tabId, tabPanelId, type TabItem } from '@/components/ui/Tabs';
import {
  COMMON_COPY,
  SECTION_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  SUBJECT_NAV_LABELS,
  WORKSPACE_COPY,
  WORKSPACE_TAB_LABELS,
} from '@/content/copy';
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
import { buildExamErrorIssueUrl } from '@/utils/githubIssue';
import { formatAttemptId, rollExamSeed } from '@/utils/seededRandom';
import { AutoDemoBar } from './AutoDemoBar';
import { ModeSelector } from './ModeSelector';
import { ObservationsPanel } from './ObservationsPanel';
import { RecordPanel } from './RecordPanel';
import { SimulatorPanel } from './SimulatorPanel';
import { VideoPanel } from './VideoPanel';
import { VivaDebuggerPanel } from './VivaDebuggerPanel';
import type { WorkspaceTabId } from './types';

const TABS_ID_BASE = 'lab-tabs';
const COPY = WORKSPACE_COPY;

const WORKSPACE_TABS: readonly TabItem<WorkspaceTabId>[] = [
  { id: 'simulator', label: WORKSPACE_TAB_LABELS.simulator ?? 'Bench', icon: SlidersHorizontal },
  { id: 'observations', label: WORKSPACE_TAB_LABELS.observations ?? 'Observations', icon: Table2 },
  { id: 'record', label: WORKSPACE_TAB_LABELS.record ?? 'Record Sheet', icon: NotebookPen },
  { id: 'viva', label: WORKSPACE_TAB_LABELS.viva ?? 'Viva & Fixes', icon: MessageCircleQuestion },
  { id: 'video', label: WORKSPACE_TAB_LABELS.video ?? 'Real Video', icon: Video },
];

/** Only the active non-bench tab renders; the bench panel stays mounted and hidden. */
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
 * Universal Lab Workspace, v3 cartoon studio: chunky header, mode picker, LabBuddy CoachBar
 * and five tabs. Strict Exam Test guard: no viva / fault markup is rendered while
 * mode === 'exam', and hints are paused.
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
      className="flex min-w-0 flex-col gap-5"
    >
      {/* Chunky workspace header */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={'/subject/' + catalog.subject}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-btn px-1 font-display text-sm font-semibold text-ink-2 transition-colors hover:text-accent-text"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {COMMON_COPY.backToSubject}
          </Link>
          <a
            href={reportUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={COPY.header.errorHint}
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <TriangleAlert className="h-4 w-4 shrink-0 text-alert-text" aria-hidden="true" />
            <span>{COPY.header.errorButton}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">({COMMON_COPY.opensInNewTab})</span>
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="subject">
            <SubjectIcon subject={catalog.subject} className="h-3.5 w-3.5" />
            {SUBJECT_NAV_LABELS[catalog.subject].label}
          </Badge>
          <Badge tone={STATUS_TONES[lab.status]}>{STATUS_LABELS[lab.status]}</Badge>
          <span className="text-xs font-semibold text-ink-2">{SECTION_LABELS[lab.section].long}</span>

          <details className="relative">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border-2 border-rim bg-card px-3.5 py-1 font-display text-xs font-semibold leading-none text-ink shadow-[0_2px_0_var(--shadow-ink)] transition-colors hover:bg-elevated">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              {COPY.header.detailsLabel}
            </summary>
            <div className="comic-card anim-pop-in absolute left-0 z-30 mt-2 w-[17.5rem] max-w-[calc(100vw-2.5rem)] p-3">
              <p className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-3">
                {COPY.header.detailsPopoverLabel}
              </p>
              <dl className="flex flex-col gap-1.5 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="font-semibold text-ink-2">{COPY.header.detailsId}</dt>
                  <dd className="mono-num break-all font-medium text-ink">{lab.id}</dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="font-semibold text-ink-2">{COPY.header.detailsApparatus}</dt>
                  <dd className="mono-num break-all font-medium text-ink">
                    {lab.apparatusId ?? '—'}
                  </dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="font-semibold text-ink-2">{COPY.header.detailsSection}</dt>
                  <dd className="font-medium text-ink">{SECTION_LABELS[lab.section].long}</dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="font-semibold text-ink-2">{COPY.header.detailsStatus}</dt>
                  <dd className="font-medium text-ink">{STATUS_LABELS[lab.status]}</dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="font-semibold text-ink-2">{COPY.header.detailsSeed}</dt>
                  <dd className="mono-num font-medium text-ink">
                    {isExam ? formatAttemptId(seed) : COPY.header.detailsSeedClean}
                  </dd>
                </div>
              </dl>
            </div>
          </details>
        </div>

        <div>
          <h1 className="max-w-[28ch] font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold leading-[1.05] text-ink">
            {lab.title}
          </h1>
          {isExam && submission === null ? null : (
            <p className="mt-2 max-w-[68ch] text-[15px] font-semibold leading-relaxed text-ink-2 sm:text-base">
              {lab.shortDescription}
            </p>
          )}
        </div>

        {lab.status !== 'live' ? (
          <p className="flex items-start gap-2 rounded-btn border-2 border-line-strong bg-subtle px-3 py-2 text-xs font-semibold leading-relaxed text-ink-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
            <span className="max-w-[80ch]">{COPY.header.previewNote}</span>
          </p>
        ) : null}
      </header>

      {/* Mode picker + LabBuddy CoachBar */}
      <section className="flex min-w-0 flex-col gap-3" aria-labelledby="mode-heading">
        <h2 id="mode-heading" className="font-display text-lg font-bold text-ink">
          {COPY.modeLabel}
        </h2>
        <ModeSelector mode={mode} onChange={handleModeChange} />

        <CoachBar
          key={mode}
          mode={mode}
          steps={mode === 'learn' ? guidedSteps : mode === 'auto-demo' ? watchSteps : []}
          stepIndex={mode === 'auto-demo' ? watchIndex : guidedStep}
          onStepChange={mode === 'auto-demo' ? setDemoStep : setGuidedStep}
          clue={mode === 'learn' ? clueText : undefined}
          examElapsed={formatElapsed(elapsed)}
          examControls={isExam ? examControls : undefined}
          showStepCounter={!isLiveApparatus}
        />
      </section>

      {mode === 'auto-demo' ? (
        <AutoDemoBar
          steps={watchSteps}
          stepIndex={watchIndex}
          onStepChange={setDemoStep}
          isLive={isLiveApparatus}
        />
      ) : null}

      {/* Five standardized sections */}
      <div className="flex min-w-0 flex-col gap-4">
        <Tabs
          tabs={WORKSPACE_TABS}
          activeId={tab}
          onChange={setTab}
          ariaLabel={COPY.tabsLabel}
          idBase={TABS_ID_BASE}
        />

        {/* The bench stays mounted (hidden when inactive) so bench state survives tab switches. */}
        <div
          role={tab === 'simulator' ? 'tabpanel' : undefined}
          id={tabPanelId(TABS_ID_BASE, 'simulator')}
          aria-labelledby={tab === 'simulator' ? tabId(TABS_ID_BASE, 'simulator') : undefined}
          tabIndex={tab === 'simulator' ? 0 : -1}
          hidden={simulatorPanelHidden(tab)}
          className="min-w-0 rounded-card"
        >
          <SimulatorPanel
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

        {simulatorPanelHidden(tab) ? (
          <div
            role="tabpanel"
            id={tabPanelId(TABS_ID_BASE, tab)}
            aria-labelledby={tabId(TABS_ID_BASE, tab)}
            tabIndex={0}
            className="min-w-0 rounded-card"
          >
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
          </div>
        ) : null}
      </div>

      <p className="max-w-[68ch] px-1 text-xs leading-relaxed text-ink-3">
        {COPY.footerNote}
      </p>
    </div>
  );
}
