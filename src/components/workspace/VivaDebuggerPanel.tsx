import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Lightbulb,
  Lock,
  Wrench,
} from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { WORKSPACE_COPY } from '@/content/copy';
import type { ExamMode, LabDefinition, VivaItem } from '@/types';
import { cn } from '@/utils/cn';

const VIVA = WORKSPACE_COPY.viva;
const DEBUGGER = WORKSPACE_COPY.debugger;

const DIFFICULTY_TONE: Record<VivaItem['difficulty'], BadgeTone> = {
  easy: 'ok',
  medium: 'warn',
  hard: 'bad',
};

/** Viva Voce accordion + "What Went Wrong?" notes, both locked during Exam Test. */
export function VivaDebuggerPanel({
  lab,
  mode,
  onSwitchToLearn,
}: {
  lab: LabDefinition;
  mode: ExamMode;
  onSwitchToLearn: () => void;
}) {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set<string>());

  // Exam integrity: neither viva answers nor "What Went Wrong?" cards are rendered into the DOM.
  if (mode === 'exam') {
    return (
      <section
        className="comic-card flex max-w-[62ch] flex-col items-start gap-3 p-5 sm:p-6"
        aria-labelledby="viva-exam-guard-title"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-rim bg-mango text-[#1A1412]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 id="viva-exam-guard-title" className="font-display text-xl font-bold text-ink sm:text-2xl">
          {VIVA.examTitle}
        </h2>
        <p className="text-sm font-semibold leading-relaxed text-ink-2 sm:text-[15px]">
          {VIVA.examText}
        </p>
        <Button variant="primary" onClick={onSwitchToLearn} className="mt-1">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {VIVA.switchToLearn}
        </Button>
      </section>
    );
  }

  const toggle = (id: string) => {
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-7">
      <section className="flex flex-col gap-3" aria-labelledby="viva-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="viva-heading" className="font-display text-xl font-bold text-ink">
              {VIVA.heading}
            </h2>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-ink-2">{VIVA.subtitle}</p>
          </div>
          {lab.vivaBank.length > 0 ? (
            <Badge tone="accent" mono>
              {VIVA.count(lab.vivaBank.length)}
            </Badge>
          ) : null}
        </div>

        {lab.vivaBank.length === 0 ? (
          <EmptyState icon={BookOpen} title={VIVA.emptyTitle} text={VIVA.emptyText} />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {lab.vivaBank.map((item) => {
              const open = openIds.has(item.id);
              const panelId = 'viva-answer-' + item.id;
              return (
                <li
                  key={item.id}
                  className="overflow-hidden rounded-card border-[2.5px] border-rim bg-card shadow-[0_4px_0_var(--shadow-ink)]"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => toggle(item.id)}
                    className="flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-elevated sm:px-5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold leading-relaxed text-ink sm:text-[15px]">
                        {item.question}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-2.5">
                        <Badge tone={DIFFICULTY_TONE[item.difficulty]}>
                          {WORKSPACE_COPY.vivaLevels[item.difficulty]}
                        </Badge>
                        <span className="font-display text-xs font-semibold text-accent-text">
                          {open ? VIVA.hideAnswer : VIVA.showAnswer}
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-rim bg-mango text-[#1A1412] transition-transform duration-150',
                        open && 'rotate-180',
                      )}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                  {open ? (
                    <div
                      id={panelId}
                      className="anim-bubble-in border-t-[2.5px] border-rim bg-accent-soft px-4 py-4 text-sm leading-relaxed text-ink sm:px-5"
                    >
                      <span className="block max-w-[80ch] font-semibold">{item.answer}</span>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="debugger-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="debugger-heading" className="font-display text-xl font-bold text-ink">
              {DEBUGGER.heading}
            </h2>
            <p className="mt-1 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
              {DEBUGGER.subtitle}
            </p>
          </div>
          {lab.faultDebugger.length > 0 ? (
            <Badge tone="outline" mono>
              {DEBUGGER.count(lab.faultDebugger.length)}
            </Badge>
          ) : null}
        </div>

        {lab.faultDebugger.length === 0 ? (
          <EmptyState icon={Wrench} title={DEBUGGER.emptyTitle} text={DEBUGGER.emptyText} />
        ) : (
          <ul className="flex flex-col gap-3">
            {lab.faultDebugger.map((item) => (
              <li
                key={item.id}
                className="comic-card-soft px-4 py-4 sm:px-5"
              >
                <dl className="flex flex-col">
                  <div className="grid gap-x-5 gap-y-1 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start">
                    <dt className="inline-flex items-center gap-1.5 self-start rounded-full border-2 border-rim bg-alert-fill px-2.5 py-0.5 font-display text-xs font-semibold text-white">
                      <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {DEBUGGER.symptom}
                    </dt>
                    <dd className="text-sm font-bold leading-relaxed text-ink sm:text-[15px]">
                      {item.symptom}
                    </dd>
                  </div>
                  <div className="mt-3 grid gap-x-5 gap-y-1 border-t-2 border-line pt-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start">
                    <dt className="inline-flex items-center gap-1.5 self-start rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 font-display text-xs font-semibold text-[#1A1412]">
                      <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {DEBUGGER.cause}
                    </dt>
                    <dd className="text-sm font-semibold leading-relaxed text-ink-2">{item.cause}</dd>
                  </div>
                  <div className="mt-3 grid gap-x-5 gap-y-1 border-t-2 border-line pt-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start">
                    <dt className="inline-flex items-center gap-1.5 self-start rounded-full border-2 border-rim bg-palm px-2.5 py-0.5 font-display text-xs font-semibold text-[#1A1412]">
                      <CircleCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {DEBUGGER.fix}
                    </dt>
                    <dd className="text-sm font-semibold leading-relaxed text-ink-2">{item.fix}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
