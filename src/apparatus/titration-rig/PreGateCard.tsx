import { CheckCircle2, CircleAlert, Lock, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PRE_GATE_ITEMS, type PreGateChecks, type PreGateItemSpec } from './engine';

export interface PreGateCardProps {
  checks: PreGateChecks;
  onChecksChange: (next: PreGateChecks) => void;
  /** True when all four confirmations are ticked. */
  allTicked: boolean;
  /** True when the gate is cleared (unlocks the burette in Exam Test and completes coach step 1). */
  complete: boolean;
  /** Exam Test: the stopcock, Stream and Drop stay locked until the gate is cleared. */
  locked: boolean;
  examMode: boolean;
  /** Advisory countdown in seconds (never bricks the student at 0:00). */
  timeRemainingSeconds: number;
  feedback: { tone: 'ok' | 'bad'; text: string } | null;
  /** Preset confirmation items (defaults to the four che-01 checks). */
  items?: readonly PreGateItemSpec[];
  /** Titrant name used in the gate description (defaults to che-01 KMnO4). */
  titrantName?: string;
  disabled?: boolean;
  /** True once the bench has moved past the Gate stage: renders a compact "gate cleared" strip. */
  collapsed?: boolean;
  onStart: () => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

/**
 * 5-minute Principle & Procedure pre-gate (3 verified marks).
 * Exam Test locks the burette controls until all four confirmations are ticked and Start is pressed.
 * Guided Practice keeps the card quick and interactive; the timer is advisory in every mode.
 */
export function PreGateCard({
  checks,
  onChecksChange,
  allTicked,
  complete,
  locked,
  examMode,
  timeRemainingSeconds,
  feedback,
  items = PRE_GATE_ITEMS,
  titrantName = 'KMnO4',
  disabled = false,
  collapsed = false,
  onStart,
}: PreGateCardProps) {
  const expired = timeRemainingSeconds <= 0;
  const buttonDisabled = disabled || !allTicked || complete;

  // Gate stage is done: the desk keeps a one-line "gate cleared" marker (same status contract).
  if (collapsed && complete) {
    return (
      <section
        id="titration-pregate"
        aria-label="Principle and procedure gate"
        className="flex flex-wrap items-center justify-between gap-2 rounded-btn border-2 border-rim bg-card px-3 py-2 shadow-[0_2px_0_var(--shadow-ink)]"
      >
        <span className="font-display text-xs font-bold text-ink">Principle &amp; Procedure Gate</span>
        <p
          role="status"
          data-pregate-lock="unlocked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-palm px-3 py-1.5 text-xs font-bold text-[#1A1412]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Gate cleared — the 3 verified gate marks are banked. Nice one!</span>
        </p>
      </section>
    );
  }

  return (
    <section
      id="titration-pregate"
      aria-labelledby="titration-pregate-heading"
      className="comic-card flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 id="titration-pregate-heading" className="font-display text-lg font-bold text-ink sm:text-xl">
            Principle &amp; Procedure Gate
          </h3>
          <p className="text-xs font-semibold text-ink-2">
            Clear all four checks before running {titrantName} from the burette.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={expired ? 'warn' : 'mango'} mono>
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {expired ? '00:00 advisory' : formatClock(timeRemainingSeconds) + ' advisory'}
          </Badge>
          <Badge tone={complete ? 'ok' : 'neutral'} mono>
            3 verified marks
          </Badge>
        </div>
      </div>

      {/* Lock / unlock status banner */}
      {locked ? (
        <p
          role="status"
          data-pregate-lock="locked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-accent-soft px-3 py-2 text-xs font-bold text-accent-text"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Burette locked: tick all four checks and press Start Titration to unlock Stream and Drop.
          </span>
        </p>
      ) : complete ? (
        <p
          role="status"
          data-pregate-lock="unlocked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-palm px-3 py-2 text-xs font-bold text-[#1A1412]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Gate cleared — the 3 verified gate marks are banked. Nice one!</span>
        </p>
      ) : (
        <p className="text-xs font-semibold text-ink-2">
          Tick each confirmation, then press Start Titration. The 5:00 timer is advisory only.
        </p>
      )}

      {expired && !complete ? (
        <p className="text-xs font-semibold text-accent-text">
          Time is up on the advisory timer — no lock-out. Finish the four checks to continue.
        </p>
      ) : null}

      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.key}>
            <label
              className={
                'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-btn border-2 px-3 py-2 text-xs font-semibold text-ink hover:border-rim ' +
                (checks[item.key] ? 'border-rim bg-elevated' : 'border-line bg-card') +
                (disabled ? ' cursor-not-allowed opacity-70' : '')
              }
            >
              <input
                type="checkbox"
                name={'titration-gate-' + item.key}
                checked={checks[item.key]}
                disabled={disabled || complete}
                onChange={(event) =>
                  onChecksChange({ ...checks, [item.key]: event.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#F3722C]"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-bold leading-snug">{item.label}</span>
                {!examMode ? (
                  <span className="text-[11px] font-semibold leading-snug text-ink-2">
                    {item.detail}
                  </span>
                ) : null}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          id="titration-gate-start"
          variant={allTicked && !complete ? 'primary' : 'secondary'}
          size="lg"
          sfx={false}
          disabled={buttonDisabled}
          onClick={onStart}
          className="w-full sm:w-auto"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {complete ? 'Gate Cleared' : 'Start Titration'}
        </Button>
        {!complete ? (
          <span className="text-xs font-semibold text-ink-2">
            {allTicked
              ? 'All four ticked — press Start Titration.'
              : 'Tick all four confirmations to enable Start.'}
          </span>
        ) : null}
      </div>

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={
            'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
            (feedback.tone === 'ok'
              ? 'bg-palm text-[#1A1412]'
              : 'bg-accent-soft text-accent-text')
          }
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </p>
      ) : null}
    </section>
  );
}
