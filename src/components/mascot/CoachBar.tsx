import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useRoast } from '@/app/AppProviders';
import { pickBonusRoast } from '@/data/roastCopy';
import type { ExamMode } from '@/types';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';
import { LabBuddy, type BuddyFx, type BuddyMood } from './LabBuddy';

/** Renders a bubble line where *phrase* becomes a Mango Gold .punch-highlight marker. */
export function PunchText({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, index) =>
        part.length > 2 && part.startsWith('*') && part.endsWith('*') ? (
          <span key={index} className="punch-highlight">
            {part.slice(1, -1)}
          </span>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

export interface CoachReaction {
  mood: BuddyMood;
  eyes?: 'happy-arcs' | 'alert-dots' | 'deadpan-lids' | 'shock-wide' | 'closed-strain';
  mouth?: 'big-laugh' | 'o-gasp' | 'deadpan-dash' | 'wavy-frown' | 'grimace' | 'smirk';
  fx?: BuddyFx;
  text: string;
}

export interface CoachBarProps {
  mode: ExamMode;
  /** Guided Practice micro-steps or Watch How procedure steps (unused in Exam Test). */
  steps: readonly string[];
  /** Optional shared step index (Watch How keeps AutoDemoBar and CoachBar in sync). */
  stepIndex?: number;
  onStepChange?: (next: number) => void;
  /** Revealed by "Give me a clue" in Guided Practice only. */
  clue?: string;
  /** Optional reaction override (for future live simulator feedback). */
  reaction?: CoachReaction | null;
  /** Exam Test extras: elapsed timer text + the attempt controls node. */
  examElapsed?: string;
  examControls?: ReactNode;
  /** Hide the shell step counter when a live bench shows its own (default true). */
  showStepCounter?: boolean;
  className?: string;
}

const IDLE_NUDGE_MS = 15000;

/**
 * Baby-steps Coach Bar: LabBuddy + chunky comic speech bubble.
 * Guided Practice / Watch How: one micro-step at a time, Back / Next / clue, 15s idle nudge.
 * Exam Test: deadpan, silent LabBuddy + timer + attempt controls, zero hints.
 */
export function CoachBar({
  mode,
  steps,
  stepIndex,
  onStepChange,
  clue,
  reaction = null,
  examElapsed,
  examControls,
  showStepCounter = true,
  className,
}: CoachBarProps) {
  const { roast, tier } = useRoast();
  const isExam = mode === 'exam';
  const isGuided = mode === 'learn';

  const [internalIndex, setInternalIndex] = useState(0);
  const index = Math.min(stepIndex ?? internalIndex, Math.max(0, steps.length - 1));
  const total = steps.length;
  const lastIndex = Math.max(0, total - 1);

  const [clueOpen, setClueOpen] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [bonus, setBonus] = useState<string | null>(null);
  const bonusSeed = useRef(0);
  const bonusTimer = useRef<number | null>(null);
  const nudgeTimer = useRef<number | null>(null);

  const changeStep = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, next));
      if (clamped === index) return;
      playSfx('whoosh-snap');
      setClueOpen(false);
      setNudging(false);
      setBonus(null);
      if (stepIndex === undefined) setInternalIndex(clamped);
      onStepChange?.(clamped);
    },
    [index, lastIndex, onStepChange, stepIndex],
  );

  // Clear transient bubble states when the mode prop changes (render-time reset; no effect).
  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setClueOpen(false);
    setNudging(false);
    setBonus(null);
  }

  // 15-second idle nudge: Guided Practice only; paused completely in Exam Test.
  useEffect(() => {
    if (!isGuided || reaction || clueOpen || bonus) return;
    if (nudgeTimer.current !== null) window.clearTimeout(nudgeTimer.current);
    nudgeTimer.current = window.setTimeout(() => setNudging(true), IDLE_NUDGE_MS);
    return () => {
      if (nudgeTimer.current !== null) window.clearTimeout(nudgeTimer.current);
    };
  }, [isGuided, reaction, clueOpen, bonus, index]);

  useEffect(
    () => () => {
      if (bonusTimer.current !== null) window.clearTimeout(bonusTimer.current);
      if (nudgeTimer.current !== null) window.clearTimeout(nudgeTimer.current);
    },
    [],
  );

  const wake = () => {
    if (nudging) setNudging(false);
  };

  const handleEasterEgg = () => {
    bonusSeed.current += 1;
    setBonus(pickBonusRoast(tier, bonusSeed.current - 1));
    setClueOpen(false);
    setNudging(false);
    if (bonusTimer.current !== null) window.clearTimeout(bonusTimer.current);
    bonusTimer.current = window.setTimeout(() => setBonus(null), 7000);
  };

  const stepText =
    steps[index] ?? (mode === 'auto-demo' ? roast.loading : roast.practiceWelcome);

  let mood: BuddyMood = isGuided ? 'coaching' : mode === 'auto-demo' ? 'happy' : 'deadpan';
  let fx: BuddyFx | undefined;
  let badge: string = isExam ? 'Exam Test' : mode === 'auto-demo' ? 'Watch How' : 'Guided Practice';
  let text = stepText;
  const isStep = !isExam && !reaction && !clueOpen && !bonus && !nudging;

  if (isExam) {
    text = roast.examWelcome;
  } else if (reaction) {
    mood = reaction.mood;
    fx = reaction.fx;
    text = reaction.text;
    badge = 'Lab Buddy';
  } else if (bonus) {
    mood = 'celebrate';
    fx = { check: true };
    text = bonus;
    badge = 'Easter egg!';
  } else if (clueOpen && clue) {
    mood = 'happy';
    fx = { question: true };
    text = 'Clue: ' + clue;
    badge = 'Clue';
  } else if (nudging && isGuided) {
    mood = 'sleepy';
    text = roast.idleNudge;
  }

  return (
    <section
      aria-label="Lab Buddy coach"
      data-mode={mode}
      onPointerDown={wake}
      className={cn(
        'comic-card flex min-w-0 flex-col items-stretch gap-3 p-3 sm:flex-row sm:gap-3.5 sm:p-4',
        className,
      )}
    >
      <div className="flex shrink-0 items-center justify-center self-center">
        <LabBuddy
          key={mode}
          mood={mood}
          fx={fx}
          size={82}
          animate={!isExam}
          onEasterEgg={isExam ? undefined : handleEasterEgg}
          className="h-auto"
        />
      </div>

      {/* Speech bubble with chunky ink rim + directional tail (UP on <640px, LEFT on sm:+) */}
      <div className="relative flex min-w-0 flex-1 flex-col justify-center rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_4px_0_var(--shadow-ink)] sm:px-4 sm:py-3.5">
        <span
          aria-hidden="true"
          className="absolute -top-[9px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-l-[2.5px] border-t-[2.5px] border-rim bg-elevated sm:-left-[9px] sm:top-1/2 sm:translate-x-0 sm:-translate-y-1/2 sm:border-b-[2.5px] sm:border-t-0"
        />

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone={isExam ? 'warn' : bonus ? 'ok' : reaction ? 'subject' : 'accent'}>{badge}</Badge>
          {isStep && showStepCounter && total > 0 ? (
            <span className="mono-num text-xs font-medium text-ink-3">
              {'Step ' + (index + 1) + ' of ' + total}
            </span>
          ) : null}
          {isExam ? (
            <span className="ms-auto inline-flex items-center gap-1.5 rounded-full border-2 border-rim bg-card px-2.5 py-0.5 font-display text-xs font-semibold text-ink">
              <Timer className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <span className="mono-num" role="timer" aria-label={'Elapsed ' + (examElapsed ?? '00:00')}>
                {examElapsed ?? '00:00'}
              </span>
            </span>
          ) : null}
        </div>

        <p
          key={badge + ':' + index + ':' + (clueOpen ? 'c' : '') + (bonus ? 'b' : '') + (nudging ? 'n' : '')}
          aria-live={isExam ? 'off' : 'polite'}
          className={cn(
            'anim-bubble-in mt-1.5 text-[15px] font-semibold leading-relaxed text-ink sm:text-base',
            nudging && !clueOpen && !bonus && !reaction && 'anim-slam-shake',
          )}
        >
          <PunchText text={text} />
        </p>

        {isExam && examControls ? <div className="mt-2.5">{examControls}</div> : null}

        {!isExam && (showStepCounter || (isGuided && clue)) ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {showStepCounter ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  sfx={false}
                  onClick={() => changeStep(index - 1)}
                  disabled={index <= 0 || total < 2}
                  aria-label="Previous step"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  sfx={false}
                  onClick={() => changeStep(index + 1)}
                  disabled={index >= lastIndex || total < 2}
                  aria-label="Next step"
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </>
            ) : null}
            {isGuided && clue ? (
              <Button
                variant={clueOpen ? 'mango' : 'soft'}
                size="sm"
                sfx={false}
                aria-pressed={clueOpen}
                onClick={() => {
                  const next = !clueOpen;
                  setClueOpen(next);
                  setNudging(false);
                  setBonus(null);
                  if (next) playSfx('ding-sparkle');
                }}
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                {roast.clueBtn}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
