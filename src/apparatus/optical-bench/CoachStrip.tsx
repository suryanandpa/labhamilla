import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import type { CoachEngineController } from '@/components/mascot/useCoachEngine';
import { playSfx } from '@/utils/sfx';

/** Shared inline micro-step coach strip (hidden strictly in Exam Test and Watch How). */
function CoachStrip({ coach }: { coach: CoachEngineController }) {
  return (
    <div className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]">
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
      <p className="mt-2 text-sm font-bold leading-relaxed text-ink">
        <PunchText text={coach.view.text} />
      </p>
      {coach.view.showClue && coach.view.clueText ? (
        <p className="mt-2 rounded-btn border-2 border-rim bg-mango/40 px-3 py-2 text-xs font-semibold leading-relaxed text-ink">
          {coach.view.clueText}
        </p>
      ) : null}
    </div>
  );
}

export { CoachStrip };
