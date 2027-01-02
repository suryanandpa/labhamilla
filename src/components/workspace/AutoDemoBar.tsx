import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { WORKSPACE_COPY } from '@/content/copy';

const STEP_INTERVAL_MS = 3200;
const COPY = WORKSPACE_COPY.autoDemo;

function detectSpeechSupport(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  } catch {
    return false;
  }
}

/**
 * Watch How preview bar: step through the authored procedure script, optional browser
 * speech narration (nothing leaves the device). Step index is controlled by LabWorkspace
 * so the CoachBar bubble and this bar stay on the same step.
 */
export function AutoDemoBar({
  steps,
  stepIndex,
  onStepChange,
  isLive = false,
}: {
  steps: readonly string[];
  stepIndex: number;
  onStepChange: (next: number) => void;
  isLive?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [narrationSupported] = useState(detectSpeechSupport);
  const [narrationOn, setNarrationOn] = useState(false);

  const total = steps.length;
  const lastIndex = Math.max(0, total - 1);
  const index = Math.max(0, Math.min(stepIndex, lastIndex));

  // Auto-advance while playing; stops on the final step. Pause whenever the step is changed
  // from outside (CoachBar Back / Next) so the two controls never fight each other.
  useEffect(() => {
    if (!playing || total === 0) return;
    const timer = window.setTimeout(() => {
      if (index >= lastIndex) {
        setPlaying(false);
      } else {
        onStepChange(index + 1);
        if (index + 1 >= lastIndex) setPlaying(false);
      }
    }, STEP_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, lastIndex, total, onStepChange]);

  // Read the current step aloud when narration is on; cancel on change / unmount.
  useEffect(() => {
    if (!narrationOn || !narrationSupported) return;
    const step = steps[index];
    if (!step) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(step);
      utterance.lang = 'en-IN';
      synth.speak(utterance);
    } catch {
      /* Speech is best-effort; captions always remain available. */
    }
    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    };
  }, [narrationOn, narrationSupported, index, steps]);

  if (total === 0) return null;

  const current = steps[index];
  const narrationActive = narrationOn && narrationSupported;

  const stepTo = (next: number) => {
    setPlaying(false);
    onStepChange(Math.max(0, Math.min(lastIndex, next)));
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (index >= lastIndex) onStepChange(0);
    setPlaying(true);
  };

  return (
    <section
      className="comic-card flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="auto-demo-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 id="auto-demo-heading" className="font-display text-lg font-bold text-ink">
            {COPY.label}
          </h2>
          {!isLive ? (
            <Badge tone="subject" mono>
              {COPY.step(index + 1, total)}
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2" role="group" aria-label={COPY.label}>
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            onClick={() => stepTo(index - 1)}
            disabled={index === 0}
            aria-label={COPY.previous}
            title={COPY.previous}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            variant="primary"
            size="icon"
            sfx={false}
            onClick={togglePlay}
            disabled={total < 2}
            aria-label={playing ? COPY.pause : COPY.play}
            title={playing ? COPY.pause : COPY.play}
          >
            {playing ? (
              <Pause className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            onClick={() => stepTo(index + 1)}
            disabled={index >= lastIndex}
            aria-label={COPY.next}
            title={COPY.next}
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Chunky progress track */}
      <div className="flex gap-1" aria-hidden="true">
        {steps.map((_, step) => (
          <span
            key={step}
            className={
              'h-2.5 flex-1 rounded-full border-2 border-rim ' +
              (step <= index ? 'bg-accent' : 'bg-subtle')
            }
          />
        ))}
      </div>

      <div className="rounded-btn border-2 border-line-strong bg-subtle px-3.5 py-3">
        <p className="text-[15px] font-semibold leading-relaxed text-ink" aria-live="polite">
          {current ?? ''}
        </p>
      </div>
      <p className="text-xs leading-relaxed text-ink-3">{isLive ? COPY.liveNote : COPY.previewNote}</p>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-line pt-3.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          {narrationSupported ? (
            <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
          ) : (
            <VolumeX className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p id="auto-demo-narration-label" className="font-display text-sm font-semibold text-ink">
              {COPY.narration}
            </p>
            <p id="auto-demo-narration-hint" className="text-xs leading-relaxed text-ink-3">
              {narrationSupported ? COPY.narrationHint : COPY.narrationUnsupported}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-display text-xs font-semibold text-ink-2">
            {narrationActive ? COPY.narrationOn : COPY.narrationOff}
          </span>
          <Switch
            checked={narrationActive}
            onChange={setNarrationOn}
            disabled={!narrationSupported}
            ariaLabelledBy="auto-demo-narration-label"
            ariaDescribedBy="auto-demo-narration-hint"
          />
        </div>
      </div>
    </section>
  );
}
