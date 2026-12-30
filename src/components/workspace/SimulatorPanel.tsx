import { Component, Suspense, createElement, type ReactNode } from 'react';
import {
  Activity,
  FlaskConical,
  Gauge,
  Layers,
  Lightbulb,
  Lock,
  MessageCircleQuestion,
  Microscope,
  NotebookPen,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Table2,
  TestTube,
  TestTubes,
  Timer,
  Volume2,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useRoast } from '@/app/AppProviders';
import { getApparatusLabel, getLazyApparatus } from '@/apparatus/registry';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  IMPERFECTION_COPY,
  MODE_LABELS,
  WORKSPACE_COPY,
} from '@/content/copy';
import type {
  ApparatusActionEvent,
  AttemptSubmission,
  AutoDemoState,
  CoachEvent,
  ExamMode,
  ImperfectionFlags,
  LabDefinition,
  ObservationRecord,
} from '@/types';
import { cn } from '@/utils/cn';
import { formatAttemptId } from '@/utils/seededRandom';
import { ExamSummaryCard } from './ExamSummaryCard';
import type { WorkspaceTabId } from './types';

const COPY = WORKSPACE_COPY.simulator;

const APPARATUS_ICONS: Readonly<Record<string, LucideIcon>> = {
  'app-vernier-callipers': Ruler,
  'app-titration-rig': FlaskConical,
  'app-virtual-microscope': Microscope,
  'app-test-tube-rack': TestTubes,
  'app-metre-bridge': Zap,
  'app-optical-bench': Lightbulb,
  'app-oscillation-rig': Activity,
  'app-acoustic-rig': Volume2,
  'app-circuit-bench': Zap,
  'app-timed-spotter': Timer,
  'app-balance-scale': Gauge,
  'app-thermal-fluid-rig': TestTube,
};

const noop = () => undefined;

/** Chunky warm loading fallback shown while a lazy apparatus chunk loads. */
export function ApparatusLoadingFallback() {
  const { roast } = useRoast();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-5 py-9 text-center"
    >
      <LabBuddy mood="coaching" size={82} />
      <p className="font-display text-lg font-bold text-ink">{roast.loading}</p>
    </div>
  );
}

interface ApparatusErrorBoundaryProps {
  resetKey: string | number;
  children: ReactNode;
}

interface ApparatusErrorBoundaryState {
  hasError: boolean;
}

/** Local boundary so a failed lazy apparatus chunk degrades gracefully inside the Bench tab. */
class ApparatusErrorBoundary extends Component<
  ApparatusErrorBoundaryProps,
  ApparatusErrorBoundaryState
> {
  state: ApparatusErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ApparatusErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ApparatusErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-5 py-8 text-center"
        >
          <LabBuddy mood="shocked" size={82} animate={false} />
          <p className="font-display text-lg font-bold text-ink">
            This apparatus chunk failed to load.
          </p>
          <p className="max-w-md text-sm font-semibold text-ink-2">
            Check that offline assets are ready and try loading the bench again.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => this.setState({ hasError: false })}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retry bench
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface SimulatorPanelProps {
  lab: LabDefinition;
  mode: ExamMode;
  seed: number;
  imperfections: ImperfectionFlags;
  sessionReadings?: readonly ObservationRecord[];
  onRecordReading?: (reading: ObservationRecord) => void;
  onDeleteReading?: (readingId: string) => void;
  onClearReadings?: () => void;
  onSubmitAttempt?: (submission: AttemptSubmission) => void;
  onCoachEvent?: (event: CoachEvent) => void;
  onActionEvent?: (event: ApparatusActionEvent) => void;
  onAutoDemoStateChange?: (state: AutoDemoState) => void;
  demoStepIndex?: number;
  resetSignal?: number;
  submission?: AttemptSubmission | null;
  onNewAttempt?: () => void;
  onJump: (tab: WorkspaceTabId) => void;
}

/**
 * Bench tab: honest "Coming Soon Bench" stage for shell-ready labs, or the lazy-loaded
 * live apparatus component wrapped in Suspense + local ErrorBoundary when registered.
 */
export function SimulatorPanel({
  lab,
  mode,
  seed,
  imperfections,
  sessionReadings = [],
  onRecordReading = noop,
  onDeleteReading,
  onClearReadings,
  onSubmitAttempt = noop,
  onCoachEvent = noop,
  onActionEvent = noop,
  onAutoDemoStateChange,
  demoStepIndex,
  resetSignal = 0,
  submission = null,
  onNewAttempt = noop,
  onJump,
}: SimulatorPanelProps) {
  const { tier } = useRoast();
  // Registry is intentionally empty in TASK-002A; TASK-002B+ registers lazy apparatus modules.
  const lazyApparatus = getLazyApparatus(lab.apparatusId);
  const isLive = Boolean(lazyApparatus);
  const apparatusLabel = getApparatusLabel(lab.apparatusId, COPY.apparatusNone);
  const StageIcon = (lab.apparatusId ? APPARATUS_ICONS[lab.apparatusId] : undefined) ?? Layers;

  const infoRows: Array<{ label: string; value: string; mono?: boolean }> = [
    {
      label: COPY.statusLabel,
      value: isLive ? COPY.statusLive : COPY.statusPreview,
    },
    { label: COPY.apparatusLabel, value: apparatusLabel },
    { label: COPY.modeLabel, value: MODE_LABELS[mode].label },
    {
      label: COPY.seedLabel,
      value: mode === 'exam' ? formatAttemptId(seed) : COPY.seedClean,
      mono: true,
    },
  ];

  return (
    <section className="flex flex-col gap-3" aria-labelledby="sim-stage-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sim-stage-heading" className="font-display text-xl font-bold text-ink">
          {COPY.heading}
        </h2>
        {!isLive ? (
          <Badge tone="warn" className="whitespace-normal text-left">
            {COPY.shellBadge}
          </Badge>
        ) : null}
      </div>

      {submission ? (
        <ExamSummaryCard submission={submission} onNewAttempt={onNewAttempt} />
      ) : null}

      <div className="comic-card overflow-hidden">
        {lazyApparatus ? (
          <div className="bench-grid p-4 sm:p-5">
            <ApparatusErrorBoundary resetKey={lab.id + ':' + resetSignal}>
              <Suspense fallback={<ApparatusLoadingFallback />}>
                {createElement(lazyApparatus, {
                  labId: lab.id,
                  mode,
                  seed: mode === 'exam' ? seed : 0,
                  imperfections,
                  roastTier: tier,
                  sessionReadings,
                  onRecordReading,
                  onDeleteReading,
                  onClearReadings,
                  onSubmitAttempt,
                  onCoachEvent,
                  onActionEvent,
                  onAutoDemoStateChange,
                  demoStepIndex,
                  resetSignal,
                })}
              </Suspense>
            </ApparatusErrorBoundary>
          </div>
        ) : (
          <>
            <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              {/* Stage bay on a warm dotted mat */}
              <div className="bench-grid relative flex min-h-[270px] flex-col items-center justify-center gap-3 border-b-[2.5px] border-rim px-5 py-9 text-center lg:border-b-0 lg:border-r-[2.5px]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 rounded-tl-[6px] border-l-[3px] border-t-[3px] border-rim"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 h-4 w-4 rounded-tr-[6px] border-r-[3px] border-t-[3px] border-rim"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 rounded-bl-[6px] border-b-[3px] border-l-[3px] border-rim"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 rounded-br-[6px] border-b-[3px] border-r-[3px] border-rim"
                />

                <span className="anim-mascot-idle inline-flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_5px_0_var(--shadow-ink)]">
                  <StageIcon className="h-9 w-9" aria-hidden="true" />
                </span>
                <p className="font-display text-xl font-bold leading-tight text-ink">
                  {apparatusLabel}
                </p>
                <p className="max-w-md text-sm font-semibold leading-relaxed text-ink-2">
                  {COPY.stageNote}
                </p>
              </div>

              <dl className="flex flex-col justify-center px-4 py-2 sm:px-5">
                {infoRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-2 border-line py-3.5 last:border-b-0"
                  >
                    <dt className="micro-label">{row.label}</dt>
                    <dd
                      className={cn(
                        'max-w-[68%] text-right text-sm font-bold leading-snug text-ink',
                        row.mono && 'mono-num',
                      )}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="border-t-[2.5px] border-rim bg-subtle px-4 py-4 sm:px-5">
              {mode === 'exam' ? (
                <p className="flex items-start gap-2 text-xs font-semibold leading-relaxed text-ink-2">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
                  <span>{COPY.examNotice}</span>
                </p>
              ) : (
                <>
                  <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                    <SlidersHorizontal
                      className="h-4 w-4 shrink-0 text-accent-text"
                      aria-hidden="true"
                    />
                    {COPY.supportedTitle}
                  </h3>
                  {lab.imperfectionsSupported.length === 0 ? (
                    <p className="mt-2 text-sm font-semibold leading-relaxed text-ink-2">
                      {COPY.supportedNone}
                    </p>
                  ) : (
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {lab.imperfectionsSupported.map((key) => {
                        const active = imperfections[key];
                        return (
                          <li
                            key={key}
                            className="flex items-start justify-between gap-3 rounded-btn border-2 border-line-strong bg-card px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="font-display text-sm font-semibold text-ink">
                                {IMPERFECTION_COPY[key].label}
                              </p>
                              <p className="mt-0.5 text-xs font-semibold leading-relaxed text-ink-2">
                                {IMPERFECTION_COPY[key].text}
                              </p>
                            </div>
                            <Badge tone={active ? 'ok' : 'neutral'} mono className="shrink-0">
                              {active ? COPY.imperfectionActive : COPY.imperfectionInactive}
                            </Badge>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </>
        )}

        <div className="flex flex-col gap-2.5 border-t-[2.5px] border-rim px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <p id="sim-jump-label" className="micro-label">
            {COPY.jumpLabel}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="sim-jump-label">
            <Button variant="secondary" size="sm" onClick={() => onJump('observations')}>
              <Table2 className="h-4 w-4" aria-hidden="true" />
              {COPY.jumpObservations}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onJump('record')}>
              <NotebookPen className="h-4 w-4" aria-hidden="true" />
              {COPY.jumpRecord}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onJump('viva')}>
              <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
              {COPY.jumpViva}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
