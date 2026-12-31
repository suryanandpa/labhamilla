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
import { APP_CONFIG } from '@/app/config';
import { hasApparatus } from '@/apparatus/registry';
import { useObservationTable } from '@/apparatus/shared/useObservationTable';
import { CoachBar } from '@/components/mascot/CoachBar';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { Switch } from '@/components/ui/Switch';
import { Tabs, tabId, tabPanelId, type TabItem } from '@/components/ui/Tabs';
import {
  COMMON_COPY,
  IMPERFECTION_COPY,
  MODE_LABELS,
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
  ImperfectionFlags,
  ImperfectionKey,
  LabDefinition,
  ObservationRecord,
  ReadingValue,
  SubjectCatalog,
} from '@/types';
import {
  flagsFromKeys,
  isImperfectionFlags,
  NO_IMPERFECTIONS,
} from '@/utils/imperfections';
import { buildExamErrorIssueUrl } from '@/utils/githubIssue';
import { formatAttemptId, rollExamSeed } from '@/utils/seededRandom';
import { safeStorage } from '@/utils/storage';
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

function loadPersistedFlags(): ImperfectionFlags {
  return safeStorage.getJson(
    APP_CONFIG.storageKeys.imperfections,
    NO_IMPERFECTIONS,
    isImperfectionFlags,
  );
}

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

/**
 * Universal Lab Workspace, v3 cartoon studio: chunky header, mode picker, LabBuddy CoachBar,
 * Real Lab Mess-Ups toggles, five tabs. Strict Exam Test guard: no viva / fault markup is
 * rendered while mode === 'exam', and hints + imperfections are paused.
 */
export function LabWorkspace({ lab, catalog }: { lab: LabDefinition; catalog: SubjectCatalog }) {
  const [mode, setMode] = useState<ExamMode>('learn');
  const [tab, setTab] = useState<WorkspaceTabId>('simulator');
  const [seed, setSeed] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [flags, setFlags] = useState<ImperfectionFlags>(loadPersistedFlags);
  const [guidedStep, setGuidedStep] = useState(0);
  const [demoStep, setDemoStep] = useState(0);
  // Watch How state reported by the live apparatus (frame count, captions, current frame).
  const [autoDemoState, setAutoDemoState] = useState<AutoDemoState | null>(null);
  // Exam Test defaults clean (false) unless the student explicitly opts in.
  const [examMessUpsOn, setExamMessUpsOn] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [submission, setSubmission] = useState<AttemptSubmission | null>(null);
  const [lastCoachEvent, setLastCoachEvent] = useState<CoachEvent | null>(null);

  const observations = useObservationTable({ labId: lab.id });
  const isLiveApparatus = hasApparatus(lab.apparatusId);

  const isExam = mode === 'exam';
  const supported = lab.imperfectionsSupported;
  const masterOn = supported.some((key) => flags[key]);
  const activeCount = isExam
    ? examMessUpsOn
      ? supported.length
      : 0
    : supported.filter((key) => flags[key]).length;

  const effectiveFlags = useMemo<ImperfectionFlags>(() => {
    if (isExam) return examMessUpsOn ? flagsFromKeys(supported) : NO_IMPERFECTIONS;
    if (!masterOn) return NO_IMPERFECTIONS;
    return flagsFromKeys(supported.filter((key) => flags[key]));
  }, [isExam, examMessUpsOn, masterOn, flags, supported]);

  // Exam timer: ticks once per second only while Exam Test is active.
  useEffect(() => {
    if (!isExam) return;
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isExam]);

  const persistFlags = (next: ImperfectionFlags) => {
    setFlags(next);
    safeStorage.setJson(APP_CONFIG.storageKeys.imperfections, next);
  };

  const handleModeChange = (next: ExamMode) => {
    if (next === mode) return;
    if (next === 'exam') {
      setSeed(rollExamSeed());
      setElapsed(0);
      setExamMessUpsOn(false);
    }
    setSubmission(null);
    setLastCoachEvent(null);
    setGuidedStep(0);
    setDemoStep(0);
    setAutoDemoState(null);
    setMode(next);
  };

  const handleMasterToggle = (next: boolean) => {
    persistFlags(next ? flagsFromKeys(supported) : NO_IMPERFECTIONS);
  };

  const handleFlagToggle = (key: ImperfectionKey, next: boolean) => {
    if (isExam || !masterOn) return;
    persistFlags({ ...flags, [key]: next });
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
  const imperfectionsOff = isExam || !masterOn;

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
        <span
          id="imperfections-heading"
          className="font-display text-[13px] font-semibold text-ink"
        >
          {COPY.imperfections.label}
        </span>
        <Badge tone={examMessUpsOn ? 'accent' : 'neutral'} mono>
          {examMessUpsOn ? COPY.imperfections.activeCount(activeCount) : COPY.imperfections.off}
        </Badge>
        <Switch
          checked={examMessUpsOn && supported.length > 0}
          onChange={setExamMessUpsOn}
          disabled={supported.length === 0}
          ariaLabelledBy="imperfections-heading"
          ariaDescribedBy="imperfections-caption"
        />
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

      <p
        id="imperfections-caption"
        className="flex items-start gap-2 text-xs leading-relaxed text-ink-2"
      >
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
        <span>
          <strong className="font-bold text-ink">{COPY.exam.hintsHidden}.</strong>{' '}
          {COPY.exam.hintsHiddenText}{' '}
          {examMessUpsOn
            ? 'Real Lab Mess-Ups are ON for this attempt and will be noted on your score card.'
            : 'Starts clean by default. Toggle Real Lab Mess-Ups on to practise with realistic bench errors.'}{' '}
          {COPY.exam.seedNote}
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
        />
      </section>

      {mode === 'auto-demo' ? (
        <AutoDemoBar steps={watchSteps} stepIndex={watchIndex} onStepChange={setDemoStep} />
      ) : null}

      {!isExam ? (
        <section
          className="comic-card-soft flex flex-col gap-3 p-4"
          aria-labelledby="imperfections-heading"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
            <SlidersHorizontal className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
            <h2 id="imperfections-heading" className="font-display text-base font-bold text-ink">
              {COPY.imperfections.label}
            </h2>
            <Badge tone={masterOn ? 'accent' : 'neutral'} mono>
              {imperfectionsOff
                ? COPY.imperfections.off
                : COPY.imperfections.activeCount(activeCount)}
            </Badge>
            <Switch
              checked={masterOn}
              onChange={handleMasterToggle}
              disabled={supported.length === 0}
              ariaLabelledBy="imperfections-heading"
              ariaDescribedBy="imperfections-caption"
              className="ms-auto -my-2.5"
            />
          </div>

          <p id="imperfections-caption" className="max-w-[80ch] text-xs leading-relaxed text-ink-2">
            {COPY.imperfections.caption} {MODE_LABELS[mode].hint}
          </p>

          {supported.length === 0 ? (
            <p className="text-xs leading-relaxed text-ink-3">{COPY.imperfections.supportedNone}</p>
          ) : (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={COPY.imperfections.supportedLabel}
            >
              {supported.map((key) => {
                const active = masterOn && flags[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    title={IMPERFECTION_COPY[key].text}
                    disabled={!masterOn}
                    onClick={() => handleFlagToggle(key, !flags[key])}
                    className={
                      'inline-flex min-h-11 items-center gap-2 rounded-full border-[2.5px] px-3.5 py-1.5 font-display text-xs font-semibold leading-none transition-all duration-100 disabled:cursor-not-allowed disabled:opacity-50 ' +
                      (active
                        ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                        : 'border-line-strong bg-card text-ink-2 hover:border-rim hover:bg-elevated hover:text-ink')
                    }
                  >
                    <span
                      aria-hidden="true"
                      className={
                        'h-2 w-2 shrink-0 rounded-full border-2 border-rim ' +
                        (active ? 'bg-mango' : 'bg-subtle')
                      }
                    />
                    {IMPERFECTION_COPY[key].label}
                  </button>
                );
              })}
            </div>
          )}
        </section>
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

        <div
          role="tabpanel"
          id={tabPanelId(TABS_ID_BASE, tab)}
          aria-labelledby={tabId(TABS_ID_BASE, tab)}
          tabIndex={0}
          className="min-w-0 rounded-card"
        >
          {tab === 'simulator' ? (
            <SimulatorPanel
              lab={lab}
              mode={mode}
              seed={seed}
              imperfections={effectiveFlags}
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
          ) : null}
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
      </div>

      <p className="max-w-[68ch] px-1 text-xs leading-relaxed text-ink-3">
        {COPY.footerNote}
      </p>
    </div>
  );
}
