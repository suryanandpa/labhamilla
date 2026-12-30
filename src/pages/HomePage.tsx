import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, NotebookPen } from 'lucide-react';
import { useRoast } from '@/app/AppProviders';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { PunchText } from '@/components/mascot/CoachBar';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { SUBJECT_CODES } from '@/components/ui/subjectMeta';
import { HOME_COPY, SUBJECT_NAV_LABELS } from '@/content/copy';
import { pickBonusRoast } from '@/data/roastCopy';
import { FLAGSHIP_LABS, SUBJECT_SUMMARIES } from '@/data/syllabusIndex';
import { cn } from '@/utils/cn';
import { useOnlineStatus } from '@/utils/useOnlineStatus';

/** Hero LabBuddy with the 3-tier greeting bubble and 5-tap Easter egg. */
function HeroBuddy() {
  const { roast, tier } = useRoast();
  const [bonus, setBonus] = useState<string | null>(null);
  const seed = useRef(0);
  const timer = useRef<number | null>(null);

  const handleEgg = () => {
    seed.current += 1;
    setBonus(pickBonusRoast(tier, seed.current - 1));
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setBonus(null), 6500);
  };

  const line = bonus ?? roast.primaryCta;

  return (
    <div className="relative flex flex-col items-center justify-center gap-2 px-2 py-3 sm:py-5">
      {/* Speech bubble */}
      <div
        key={line}
        className="anim-pop-in relative max-w-[17rem] rounded-card border-[2.5px] border-rim bg-elevated px-4 py-3 text-center shadow-[0_4px_0_var(--shadow-ink)]"
      >
        <p className="font-display text-lg font-bold leading-snug text-ink">
          <PunchText text={line} />
        </p>
        <span
          aria-hidden="true"
          className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-[2.5px] border-r-[2.5px] border-rim bg-elevated"
        />
      </div>
      <LabBuddy
        mood={bonus ? 'celebrate' : 'happy'}
        fx={bonus ? { check: true } : undefined}
        size={168}
        onEasterEgg={handleEgg}
        className="mt-3"
      />
    </div>
  );
}

/**
 * Home: warm cartoon studio entry. LabBuddy greets you, one big Start Practicing CTA,
 * four subject tiles and the four flagship Quick-Start Practicals. No KPI counters,
 * no feature pillars, warm-only palette.
 */
export default function HomePage() {
  const online = useOnlineStatus();

  return (
    <div className="flex flex-col gap-9 sm:gap-11">
      {/* Hero */}
      <section aria-labelledby="home-hero-title" className="comic-card overflow-hidden">
        <div className="grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8">
          <div className="flex min-w-0 flex-col items-start">
            <Badge tone="mango" className="mb-3">
              {HOME_COPY.targetNote}
            </Badge>
            <h1
              id="home-hero-title"
              className="font-display text-[clamp(2.75rem,7vw,4.5rem)] font-bold leading-[0.95] tracking-[-0.02em] text-ink"
            >
              Lab<span className="punch-highlight">hamilla</span>
            </h1>
            <p className="mt-4 max-w-[46ch] text-base font-semibold leading-relaxed text-ink-2 sm:text-lg">
              {HOME_COPY.intro}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/subject/physics"
                className={buttonClasses({ variant: 'primary', size: 'lg' })}
              >
                {HOME_COPY.startCta}
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className={buttonClasses({ variant: 'secondary', size: 'lg' })}
              >
                {HOME_COPY.aboutLink}
              </Link>
            </div>

            <p
              role="status"
              className="mt-6 flex max-w-[48ch] flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold leading-relaxed text-ink-2"
            >
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-rim bg-card px-2.5 py-0.5 font-display text-ink">
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2.5 w-2.5 shrink-0 rounded-full border-2 border-rim',
                    online ? 'bg-palm' : 'bg-mango',
                  )}
                />
                {HOME_COPY.offlineReady}
              </span>
              <span>{online ? HOME_COPY.offlineOnline : HOME_COPY.offlineOffline}</span>
            </p>
          </div>

          <div className="bench-grid rounded-card border-[2.5px] border-rim">
            <HeroBuddy />
          </div>
        </div>
      </section>

      {/* Four subject tiles */}
      <section aria-labelledby="home-subjects-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="home-subjects-title"
            className="font-display text-[clamp(1.5rem,3vw,2rem)] font-bold text-ink"
          >
            {HOME_COPY.subjectsTitle}
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
            {HOME_COPY.targetNote}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {SUBJECT_SUMMARIES.map((summary) => (
            <Link
              key={summary.subject}
              to={'/subject/' + summary.subject}
              data-subject={summary.subject}
              className="comic-card group flex flex-col p-5 transition-transform duration-100 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[2.5px] border-rim bg-subject text-[color:var(--subject-on)] shadow-[0_3px_0_var(--shadow-ink)]"
                >
                  <SubjectIcon subject={summary.subject} className="h-6 w-6" />
                </span>
                <Badge tone="subject" mono>
                  {summary.rubric.totalMarks + ' ' + HOME_COPY.marksLabel}
                </Badge>
              </div>

              <h3 className="mt-4 font-display text-2xl font-bold leading-tight text-ink">
                {summary.name}
              </h3>
              <p className="mt-1.5 max-w-[46ch] text-sm font-semibold leading-relaxed text-ink-2">
                {summary.tagline}
              </p>

              <div className="mt-4 flex items-center justify-between gap-3 border-t-2 border-line pt-3.5">
                <span className="mono-num text-xs font-semibold text-ink-3">
                  {summary.labCount + ' ' + HOME_COPY.labsLabel + ' / ' + SUBJECT_CODES[summary.subject]}
                </span>
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-subject-text">
                  {HOME_COPY.subjectLink}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-100 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Quick-Start Practicals */}
      <section aria-labelledby="home-priority-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="home-priority-title"
            className="font-display text-[clamp(1.5rem,3vw,2rem)] font-bold text-ink"
          >
            {HOME_COPY.priorityTitle}
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
            {HOME_COPY.priorityNote}
          </p>
        </div>

        <ul className="comic-card overflow-hidden">
          {FLAGSHIP_LABS.map((lab, index) => (
            <li
              key={lab.id}
              className={index > 0 ? 'border-t-2 border-line' : undefined}
            >
              <Link
                to={'/lab/' + lab.id}
                data-subject={lab.subject}
                className="group flex items-center gap-3.5 px-4 py-4 transition-colors hover:bg-elevated sm:gap-4 sm:px-5"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[2.5px] border-rim bg-subject text-[color:var(--subject-on)]"
                >
                  <SubjectIcon subject={lab.subject} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-snug text-ink">
                    {lab.title}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-ink-2">
                    <span>{SUBJECT_NAV_LABELS[lab.subject].label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="mono-num text-ink-3">{lab.id}</span>
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-rim bg-card px-3 py-1.5 font-display text-xs font-bold text-ink shadow-[0_2px_0_var(--shadow-ink)] transition-colors group-hover:bg-accent">
                  <NotebookPen className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
                  {HOME_COPY.open}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-100 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
