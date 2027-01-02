import { useEffect, useRef } from 'react';
import { Award, CircleCheck, RotateCcw, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useRoast } from '@/app/AppProviders';
import { LabBuddy, type BuddyMood } from '@/components/mascot/LabBuddy';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { AttemptSubmission, RubricVerdict } from '@/types';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

export interface ExamSummaryCardProps {
  submission: AttemptSubmission;
  onNewAttempt: () => void;
  className?: string;
}

const VERDICT_META: Readonly<
  Record<RubricVerdict, { label: string; tone: BadgeTone; mood: BuddyMood }>
> = {
  distinction: { label: 'Distinction', tone: 'ok', mood: 'celebrate' },
  pass: { label: 'Passed', tone: 'mango', mood: 'happy' },
  'needs-practice': { label: 'Needs practice', tone: 'accent', mood: 'wrong' },
  empty: { label: 'No marks earned', tone: 'bad', mood: 'shocked' },
};

/** Humanises internal machine notes (e.g. practice-readiness-items:3/5, trial_slot_reused). */
export function formatSubmissionNote(note: string): string {
  const readiness = note.match(/^practice-readiness-items:(\d+)\/(\d+)$/);
  if (readiness) return 'Practice readiness: ' + readiness[1] + '/' + readiness[2];
  if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(note)) {
    const words = note.replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return note;
}

/**
 * Reusable chunky cartoon result card rendered after an Exam Test or Guided Practice submission.
 * Zero-blue warm progress bars, Roast Dial post-exam verdict, LabBuddy mood, and one-shot SFX.
 */
export function ExamSummaryCard({
  submission,
  onNewAttempt,
  className,
}: ExamSummaryCardProps) {
  const { roast } = useRoast();
  const { breakdown, imperfectionsOn, notes } = submission;
  const meta = VERDICT_META[breakdown.verdict];
  const playedFor = useRef<AttemptSubmission | null>(null);

  useEffect(() => {
    if (playedFor.current === submission) return;
    playedFor.current = submission;
    playSfx(breakdown.passed ? 'ding-sparkle' : 'coconut-bonk');
  }, [submission, breakdown.passed]);

  const roastLine =
    breakdown.verdict === 'distinction' || breakdown.verdict === 'pass'
      ? roast.victory
      : breakdown.verdict === 'empty'
        ? roast.bigFail
        : roast.mildWrong;

  return (
    <section
      aria-labelledby="exam-summary-heading"
      aria-live="polite"
      className={cn('comic-card anim-result-punch flex flex-col gap-5 p-4 sm:p-6', className)}
    >
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <div className="shrink-0">
          <LabBuddy mood={meta.mood} size={86} animate={breakdown.passed} />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Badge tone={meta.tone}>
              {breakdown.passed ? (
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {meta.label}
            </Badge>
            {imperfectionsOn ? (
              <Badge tone="outline">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Real Lab Mess-Ups were ON
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 sm:justify-start">
            <h3 id="exam-summary-heading" className="font-display text-2xl font-bold text-ink sm:text-3xl">
              <span className="mono-num">
                {breakdown.earnedTotal} / {breakdown.maxTotal}
              </span>
            </h3>
            <span className="mono-num rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-sm font-bold text-[#1A1412]">
              {breakdown.percentage}%
            </span>
          </div>

          <p className="text-[15px] font-bold leading-relaxed text-ink">{roastLine}</p>
          <p className="max-w-[65ch] text-sm font-semibold leading-relaxed text-ink-2">
            {breakdown.summary}
          </p>
        </div>
      </div>

      {/* Per-criterion score bars (flat warm colors only, zero blur) */}
      <ul className="divide-y-2 divide-line border-t-2 border-line pt-2" aria-label="Score breakdown">
        {breakdown.items.map((item) => {
          const fillPct = Math.round(Math.min(1, Math.max(0, item.ratio)) * 100);
          const barColor = item.full ? 'bg-palm' : item.zero ? 'bg-alert-fill' : 'bg-mango';
          return (
            <li key={item.id} className="flex flex-col gap-1.5 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                  {item.full ? (
                    <CircleCheck className="h-4 w-4 shrink-0 text-palm-text" aria-hidden="true" />
                  ) : null}
                  {item.label}
                </span>
                <span className="mono-num text-sm font-bold text-ink">
                  {item.earned} / {item.maxMarks}
                </span>
              </div>

              <div
                className="h-3.5 w-full overflow-hidden rounded-full border-2 border-rim bg-subtle"
                role="progressbar"
                aria-label={item.label}
                aria-valuemin={0}
                aria-valuemax={item.maxMarks}
                aria-valuenow={item.earned}
              >
                <div
                  className={cn('h-full border-r-2 border-rim transition-[width] duration-200', barColor, fillPct === 0 && 'border-r-0')}
                  style={{ width: fillPct + '%' }}
                />
              </div>

              <p className="text-xs font-semibold leading-relaxed text-ink-2">{item.feedback}</p>
            </li>
          );
        })}
      </ul>

      {notes && notes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <span className="micro-label">Flags</span>
          {notes.map((note, index) => (
            <Badge key={note + '-' + index} tone="neutral" mono>
              {formatSubmissionNote(note)}
            </Badge>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-line pt-4">
        <Button variant="primary" onClick={onNewAttempt}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          New Attempt
        </Button>
      </div>
    </section>
  );
}
