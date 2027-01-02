/**
 * Mobile-first fullscreen lab stage (MIT License).
 *
 * Direct /lab/<id> opens this fixed viewport stage over the shell header, nav and footer.
 * Portrait phones get a rotate gate (with session bypass); the bench stays mounted behind
 * slide-over drawers so lab work survives every tab switch.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Info,
  MessageCircleQuestion,
  MonitorPlay,
  Moon,
  NotebookPen,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Table2,
  Timer,
  TriangleAlert,
  Video,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useSfx, useTheme } from '@/app/AppProviders';
import { StageFullscreenContext } from '@/apparatus/shared/stageContext';
import { CoachBar } from '@/components/mascot/CoachBar';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { tabId, tabPanelId } from '@/components/ui/Tabs';
import {
  COMMON_COPY,
  MODE_LABELS,
  SECTION_LABELS,
  SFX_COPY,
  STATUS_LABELS,
  SUBJECT_NAV_LABELS,
  THEME_COPY,
  WORKSPACE_COPY,
} from '@/content/copy';
import type { ExamMode, LabDefinition, SubjectCatalog } from '@/types';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';
import type { WorkspaceTabId } from './types';

const COPY = WORKSPACE_COPY;
const PORTRAIT_BYPASS_KEY = 'labhamilla.stage.portrait-bypass';

const MODES: ReadonlyArray<{ id: ExamMode; short: string; icon: LucideIcon }> = [
  { id: 'learn', short: 'Guided', icon: BookOpen },
  { id: 'auto-demo', short: 'Watch', icon: MonitorPlay },
  { id: 'exam', short: 'Exam', icon: GraduationCap },
];

const iconButtonClass =
  'min-h-11 min-w-11 shrink-0 items-center justify-center rounded-btn border-2 border-rim bg-card text-ink shadow-[0_2px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]';
const iconButtonInlineClass = 'inline-flex ' + iconButtonClass;

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

/** Narrow portrait phones only; desktop, tablets and landscape remain gate-free. */
export function isNarrowPortrait(width: number, height: number): boolean {
  return height > width && width < 768;
}

function readBypass(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(PORTRAIT_BYPASS_KEY) === '1';
  } catch {
    return false;
  }
}

function exitNativeFullscreen(): void {
  try {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen?.()?.catch(() => undefined);
    }
  } catch {
    /* Native fullscreen is a progressive enhancement. */
  }
  try {
    if (typeof screen !== 'undefined') {
      screen.orientation?.unlock?.();
    }
  } catch {
    /* Orientation lock is a progressive enhancement. */
  }
}

function requestStageFullscreen(): void {
  try {
    void document.documentElement.requestFullscreen?.()?.catch(() => undefined);
  } catch {
    /* Unsupported browsers silently skip and navigation still happens. */
  }
  try {
    if (typeof screen !== 'undefined') {
      const orientation = screen.orientation as LockableOrientation | undefined;
      void orientation?.lock?.('landscape')?.catch(() => undefined);
    }
  } catch {
    /* iOS Safari and webviews reject orientation lock; ignore. */
  }
}

export interface RotateGateProps {
  onFullscreenSideways: () => void;
  onUsePortrait: () => void;
  onBack: () => void;
}

/** Centered warm-comic rotate card shown on narrow portrait phones. */
export function RotateGate({ onFullscreenSideways, onUsePortrait, onBack }: RotateGateProps) {
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center overflow-y-auto overscroll-contain bg-canvas p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rotate-gate-title"
        className="comic-card flex w-full max-w-sm flex-col items-center gap-3 p-5 text-center"
      >
        <svg
          viewBox="0 0 140 96"
          className="h-20 w-auto"
          role="img"
          aria-label="Phone rotating sideways"
        >
          <rect
            x="14"
            y="26"
            width="38"
            height="60"
            rx="8"
            fill="var(--surface-card)"
            stroke="var(--border-ink)"
            strokeWidth="4"
            transform="rotate(-12 33 56)"
          />
          <rect
            x="22"
            y="36"
            width="22"
            height="38"
            rx="3"
            fill="var(--accent-soft)"
            stroke="var(--border-ink)"
            strokeWidth="2.5"
            transform="rotate(-12 33 56)"
          />
          <rect
            x="64"
            y="20"
            width="64"
            height="42"
            rx="9"
            fill="var(--mango)"
            stroke="var(--border-ink)"
            strokeWidth="4"
            transform="rotate(10 96 41)"
          />
          <rect
            x="73"
            y="28"
            width="46"
            height="26"
            rx="4"
            fill="var(--surface-elevated)"
            stroke="var(--border-ink)"
            strokeWidth="2.5"
            transform="rotate(10 96 41)"
          />
          <path
            d="M62 76 Q96 90 126 60"
            fill="none"
            stroke="var(--border-ink)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M114 58 L127 58 L122 70"
            fill="none"
            stroke="var(--border-ink)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h2 id="rotate-gate-title" className="font-display text-xl font-bold text-ink">
          Rotate your phone sideways
        </h2>
        <p className="text-sm font-semibold leading-relaxed text-ink-2">
          Labs fit best in landscape view with big bottles, rulers &amp; dials.
        </p>
        <div className="flex w-full flex-col gap-2">
          <Button
            variant="primary"
            size="md"
            className="min-h-11 w-full"
            onClick={onFullscreenSideways}
          >
            Fullscreen sideways
          </Button>
          <Button
            variant="secondary"
            size="md"
            className="min-h-11 w-full"
            onClick={onUsePortrait}
          >
            Use portrait mode anyway
          </Button>
          <Button variant="ghost" size="md" className="min-h-11 w-full" onClick={onBack}>
            ← Back to list
          </Button>
        </div>
      </section>
    </div>
  );
}

export interface LandscapeLabStageProps {
  lab: LabDefinition;
  catalog: SubjectCatalog;
  mode: ExamMode;
  onModeChange: (next: ExamMode) => void;
  tab: WorkspaceTabId;
  onTabChange: (next: WorkspaceTabId) => void;
  observationCount: number;
  guidedSteps: readonly string[];
  guidedStep: number;
  onGuidedStepChange: (next: number) => void;
  showStepCounter?: boolean;
  clue: string;
  watchSteps: readonly string[];
  watchIndex: number;
  onWatchIndexChange: (next: number) => void;
  elapsedLabel: string;
  seedLabel: string;
  onNewAttempt?: () => void;
  examControls?: ReactNode;
  reportUrl: string;
  idBase: string;
  children: ReactNode;
  drawerContent?: ReactNode;
}

export function LandscapeLabStage({
  lab,
  catalog,
  mode,
  onModeChange,
  tab,
  onTabChange,
  observationCount,
  guidedSteps,
  guidedStep,
  onGuidedStepChange,
  showStepCounter = true,
  clue,
  watchSteps,
  watchIndex,
  onWatchIndexChange,
  elapsedLabel,
  seedLabel,
  onNewAttempt,
  examControls,
  reportUrl,
  idBase,
  children,
  drawerContent,
}: LandscapeLabStageProps) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { muted, toggleMuted } = useSfx();

  const [clueOpen, setClueOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const tabButtonRefs = useRef<Partial<Record<WorkspaceTabId, HTMLButtonElement | null>>>({});
  const [bypassed, setBypassed] = useState(readBypass);
  const [narrowPortrait, setNarrowPortrait] = useState(() =>
    typeof window === 'undefined' ? false : isNarrowPortrait(window.innerWidth, window.innerHeight),
  );

  const isExam = mode === 'exam';
  const showRotateGate = narrowPortrait && !bypassed;
  const portraitSheet = narrowPortrait;

  const handleExit = useCallback(() => {
    const destination = catalog.subject ? '/subject/' + catalog.subject : '/';
    exitNativeFullscreen();
    navigate(destination);
  }, [catalog.subject, navigate]);

  const closeDrawer = useCallback(() => {
    if (tab === 'simulator') return;
    onTabChange('simulator');
    tabButtonRefs.current[tab]?.focus();
  }, [tab, onTabChange]);

  // Lock page scroll behind the fixed stage and restore the prior value on unmount.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Leaving the stage while native fullscreen is active must release the browser lock.
  useEffect(() => () => exitNativeFullscreen(), []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const sync = () => setNarrowPortrait(isNarrowPortrait(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeDrawer();
      setClueOpen(false);
      setInfoOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeDrawer]);

  const bypassPortrait = () => {
    setBypassed(true);
    try {
      window.sessionStorage.setItem(PORTRAIT_BYPASS_KEY, '1');
    } catch {
      /* Private mode: bypass stays in React state for this lab. */
    }
  };

  const pickMode = (next: ExamMode) => {
    if (next === mode) return;
    playSfx('whoosh-snap');
    setClueOpen(false);
    setInfoOpen(false);
    onModeChange(next);
  };

  const guideTotal = guidedSteps.length;
  const watchTotal = watchSteps.length;
  const stepTotal = mode === 'learn' ? guideTotal : mode === 'auto-demo' ? watchTotal : 0;
  const stepCurrent = mode === 'learn' ? guidedStep : watchIndex;
  const stepLabel =
    showStepCounter && !isExam && stepTotal > 0
      ? 'Step ' + (Math.min(Math.max(0, stepCurrent), stepTotal - 1) + 1) + ' of ' + stepTotal
      : null;

  const tabs: ReadonlyArray<{ id: WorkspaceTabId; label: string; icon: LucideIcon }> = [
    { id: 'simulator', label: 'Bench', icon: SlidersHorizontal },
    { id: 'observations', label: 'Table (' + observationCount + ')', icon: Table2 },
    { id: 'record', label: 'Record', icon: NotebookPen },
    { id: 'viva', label: 'Viva', icon: MessageCircleQuestion },
    { id: 'video', label: 'Video', icon: Video },
  ];
  const activeTabLabel = tabs.find((item) => item.id === tab)?.label ?? 'Bench';

  const themeLabel = theme === 'dark' ? THEME_COPY.toLight : THEME_COPY.toDark;
  const sfxLabel = muted ? SFX_COPY.unmute : SFX_COPY.mute;
  const stageTitle = isExam
    ? SUBJECT_NAV_LABELS[catalog.subject].label + ' · Exam Test'
    : lab.title;

  return (
    <StageFullscreenContext.Provider value={true}>
      <div
        data-stage="fullscreen"
        className="fixed inset-0 z-50 flex h-dvh w-dvw flex-col overflow-hidden bg-canvas"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
        }}
      >
        {/* Slim Top Bar */}
        <header className="scrollbar-thin relative z-30 flex min-h-11 shrink-0 items-center gap-1 overflow-x-auto border-b-[2.5px] border-rim bg-card px-1 py-0.5 sm:gap-1.5 sm:px-1.5">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Exit lab"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-btn border-2 border-rim bg-canvas px-2 font-display text-xs font-semibold text-ink shadow-[0_2px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <h1
            title={stageTitle}
            className="min-w-0 flex-1 truncate font-display text-sm font-bold leading-tight text-ink"
          >
            {stageTitle}
          </h1>

          <div
            role="radiogroup"
            aria-label={COPY.modeLabel}
            className="flex shrink-0 items-center gap-0.5 rounded-btn bg-subtle"
          >
            {MODES.map((option) => {
              const selected = option.id === mode;
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={MODE_LABELS[option.id].label}
                  title={MODE_LABELS[option.id].hint}
                  onClick={() => pickMode(option.id)}
                  className={cn(
                    'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-btn border-2 px-1.5 font-display text-[11px] font-semibold leading-none transition-colors sm:px-2',
                    selected
                      ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_2px_0_var(--shadow-ink)]'
                      : 'border-transparent text-ink-2 hover:bg-card hover:text-ink',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{option.short}</span>
                </button>
              );
            })}
          </div>

          {isExam ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border-2 border-rim bg-subtle px-1.5 py-0.5 font-display text-[11px] font-semibold text-ink">
              <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span
                className="mono-num"
                role="timer"
                aria-label={'Elapsed ' + elapsedLabel}
              >
                {elapsedLabel}
              </span>
            </span>
          ) : stepLabel ? (
            <span
              className="mono-num shrink-0 whitespace-nowrap text-[11px] font-bold text-ink-2"
              aria-live="off"
            >
              {stepLabel}
            </span>
          ) : null}

          {isExam && onNewAttempt ? (
            <button
              type="button"
              onClick={onNewAttempt}
              aria-label={COPY.exam.newAttempt}
              className={cn(iconButtonInlineClass, 'gap-1 px-2 font-display text-xs font-semibold')}
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">New</span>
            </button>
          ) : null}

          {mode === 'learn' ? (
            <button
              type="button"
              onClick={() => {
                setInfoOpen(false);
                setClueOpen((open) => !open);
              }}
              aria-label="Clue"
              aria-expanded={clueOpen}
              className={cn(
                iconButtonInlineClass,
                'gap-1 px-2 font-display text-xs font-semibold',
                clueOpen && 'bg-mango text-[#1A1412]',
              )}
            >
              <MessageCircleQuestion className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Clue</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setClueOpen(false);
              setInfoOpen((open) => !open);
            }}
            aria-label="Info"
            title={COPY.header.detailsLabel}
            aria-expanded={infoOpen}
            className={cn(iconButtonInlineClass, 'gap-1 px-2 font-display text-xs font-semibold')}
          >
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Info</span>
          </button>

          <button
            type="button"
            onClick={toggleMuted}
            aria-label={sfxLabel}
            aria-pressed={muted}
            title={sfxLabel}
            className={cn(iconButtonClass, 'hidden sm:inline-flex', muted && 'bg-subtle text-ink-2')}
          >
            {muted ? (
              <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className={cn(iconButtonClass, 'hidden sm:inline-flex')}
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px] text-mango" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>
        </header>

        {clueOpen && mode === 'learn' ? (
          <div className="absolute left-1 top-14 z-40 w-[min(24rem,calc(100vw-0.5rem))] max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain">
            <CoachBar
              key={mode}
              mode={mode}
              steps={guidedSteps}
              stepIndex={guidedStep}
              onStepChange={onGuidedStepChange}
              clue={clue}
              showStepCounter={false}
              examElapsed={elapsedLabel}
            />
          </div>
        ) : null}

        {infoOpen ? (
          <section
            aria-label={COPY.header.detailsPopoverLabel}
            className="comic-card absolute left-1 right-1 top-14 z-40 mx-auto flex max-h-[calc(100dvh-4.5rem)] w-auto max-w-[22rem] flex-col gap-2.5 overflow-y-auto overscroll-contain p-3 sm:left-auto sm:right-2"
          >
            <p className="font-display text-xs font-bold uppercase tracking-wider text-ink-3">
              {COPY.header.detailsPopoverLabel}
            </p>
            <div className="flex gap-2 sm:hidden">
              <button
                type="button"
                onClick={toggleMuted}
                aria-label={sfxLabel}
                aria-pressed={muted}
                title={sfxLabel}
                className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn border-2 border-rim bg-subtle px-2.5 font-display text-xs font-semibold leading-tight text-ink transition-colors hover:bg-elevated"
              >
                {muted ? (
                  <VolumeX className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                )}
                <span>{sfxLabel}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={themeLabel}
                aria-pressed={theme === 'dark'}
                title={themeLabel}
                className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn border-2 border-rim bg-subtle px-2.5 font-display text-xs font-semibold leading-tight text-ink transition-colors hover:bg-elevated"
              >
                {theme === 'dark' ? (
                  <Sun className="h-[18px] w-[18px] shrink-0 text-mango" aria-hidden="true" />
                ) : (
                  <Moon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                )}
                <span>{themeLabel}</span>
              </button>
            </div>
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
                <dd className="mono-num font-medium text-ink">{seedLabel}</dd>
              </div>
            </dl>
            {lab.status !== 'live' ? (
              <p className="flex items-start gap-2 rounded-btn border-2 border-line-strong bg-subtle px-2.5 py-2 text-xs font-semibold leading-relaxed text-ink-2">
                <Badge tone="warn" className="shrink-0">
                  Preview
                </Badge>
                <span>{COPY.header.previewNote}</span>
              </p>
            ) : null}
            {isExam && examControls ? (
              <div className="border-t-2 border-line pt-2.5">{examControls}</div>
            ) : null}
            <a
              href={reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={COPY.header.errorHint}
              className={buttonClasses({
                variant: 'outline',
                size: 'sm',
                className: 'min-h-11 w-full',
              })}
            >
              <TriangleAlert className="h-4 w-4 shrink-0 text-alert-text" aria-hidden="true" />
              <span>{COPY.header.errorButton}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only">({COMMON_COPY.opensInNewTab})</span>
            </a>
            <p className="text-[11px] leading-relaxed text-ink-3">{COPY.footerNote}</p>
          </section>
        ) : null}

        {/* Center Hero Stage: bench stays mounted here behind every drawer. */}
        <div className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1.5 py-1 sm:px-3 [@media(max-height:480px)]:py-1">
          {children}
        </div>

        {/* Watch How compact strip docked above the bottom dock (single counter lives in top bar). */}
        {mode === 'auto-demo' && watchSteps.length > 0 ? (
          <section
            aria-label={COPY.autoDemo.label}
            className="flex shrink-0 items-center gap-1.5 border-t-2 border-line bg-card px-2 py-1.5"
          >
            <button
              type="button"
              onClick={() => onWatchIndexChange(Math.max(0, watchIndex - 1))}
              disabled={watchIndex <= 0}
              aria-label={COPY.autoDemo.previous}
              className={cn(iconButtonInlineClass, 'disabled:opacity-50')}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                onWatchIndexChange(Math.min(watchSteps.length - 1, watchIndex + 1))
              }
              disabled={watchIndex >= watchSteps.length - 1}
              aria-label={COPY.autoDemo.next}
              className={cn(iconButtonInlineClass, 'disabled:opacity-50')}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p
              className="min-w-0 flex-1 text-xs font-semibold leading-snug text-ink"
              aria-live="polite"
            >
              {watchSteps[watchIndex] ?? COPY.autoDemo.previewNote}
            </p>
          </section>
        ) : null}

        {/* Slim Bottom Dock */}
        <nav
          role="tablist"
          aria-label={COPY.tabsLabel}
          className="relative z-20 flex min-h-11 shrink-0 items-stretch gap-1 border-t-[2.5px] border-rim bg-card px-1.5 py-0.5 [@media(max-height:480px)]:py-0"
        >
          {tabs.map((item) => {
            const selected = item.id === tab;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={tabId(idBase, item.id)}
                ref={(node) => {
                  tabButtonRefs.current[item.id] = node;
                }}
                aria-selected={selected}
                aria-controls={tabPanelId(idBase, item.id)}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  if (item.id !== tab) playSfx('whoosh-snap');
                  onTabChange(item.id);
                }}
                className={cn(
                  'inline-flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-btn border-2 px-1 py-0.5 font-display text-[11px] font-semibold leading-none transition-colors [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:gap-1',
                  selected
                    ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_2px_0_var(--shadow-ink)]'
                    : 'border-transparent text-ink-2 hover:bg-elevated hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Slide-over Drawer (right on landscape, bottom sheet on narrow portrait bypass). */}
        {tab !== 'simulator' ? (
          <>
            <div
              className="absolute inset-0 z-40 bg-black/45"
              aria-hidden="true"
              onClick={closeDrawer}
            />
            <aside
              role="tabpanel"
              id={tabPanelId(idBase, tab)}
              aria-labelledby={tabId(idBase, tab)}
              className={cn(
                'absolute z-50 flex flex-col border-rim bg-card shadow-[0_0_0_3px_var(--shadow-ink)]',
                portraitSheet
                  ? 'inset-x-0 bottom-0 max-h-[78dvh] rounded-t-card border-t-[2.5px]'
                  : 'inset-y-0 right-0 w-[min(24rem,92vw)] border-l-[2.5px]',
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-line px-3 py-1.5">
                <h2 className="min-w-0 truncate font-display text-sm font-bold text-ink">
                  {activeTabLabel}
                </h2>
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Close panel"
                  className={iconButtonInlineClass}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                {drawerContent}
              </div>
            </aside>
          </>
        ) : null}

        {showRotateGate ? (
          <RotateGate
            onFullscreenSideways={requestStageFullscreen}
            onUsePortrait={bypassPortrait}
            onBack={handleExit}
          />
        ) : null}
      </div>
    </StageFullscreenContext.Provider>
  );
}
