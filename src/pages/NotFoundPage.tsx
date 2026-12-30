import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { buttonClasses } from '@/components/ui/Button';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { SUBJECT_CODES } from '@/components/ui/subjectMeta';
import { NOT_FOUND_COPY, SUBJECT_NAV_LABELS } from '@/content/copy';
import { SUBJECT_SUMMARIES } from '@/data/syllabusIndex';

export type NotFoundVariant = 'page' | 'subject' | 'lab';

const VARIANT_COPY: Record<NotFoundVariant, { title: string; message: string }> = {
  page: { title: NOT_FOUND_COPY.title, message: NOT_FOUND_COPY.message },
  subject: { title: NOT_FOUND_COPY.subjectTitle, message: NOT_FOUND_COPY.subjectMessage },
  lab: { title: NOT_FOUND_COPY.labTitle, message: NOT_FOUND_COPY.labMessage },
};

/** Chunky 404 for unknown pages, subjects (for example /#/subject/math) and lab IDs. */
export default function NotFoundPage({ variant = 'page' }: { variant?: NotFoundVariant }) {
  const copy = VARIANT_COPY[variant];

  return (
    <section
      className="comic-card mx-auto flex w-full max-w-[64ch] flex-col items-center gap-4 px-5 py-8 text-center sm:px-8 sm:py-10"
      aria-labelledby="not-found-title"
    >
      <LabBuddy mood="deadpan" size={120} animate={false} />
      <p className="font-display text-5xl font-bold leading-none text-ink">
        <span className="punch-highlight -rotate-3">{NOT_FOUND_COPY.code}</span>
      </p>
      <h1 id="not-found-title" className="font-display text-[clamp(1.8rem,4.5vw,2.5rem)] font-bold leading-[1.05] text-ink">
        {copy.title}
      </h1>
      <p className="max-w-[56ch] text-base font-semibold leading-relaxed text-ink-2">{copy.message}</p>

      <Link to="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {NOT_FOUND_COPY.home}
      </Link>

      {variant === 'subject' ? (
        <div className="mt-3 w-full">
          <p className="micro-label">{NOT_FOUND_COPY.availableSubjects}</p>
          <ul className="mt-2.5 flex flex-col gap-2 text-left">
            {SUBJECT_SUMMARIES.map((summary) => (
              <li key={summary.subject}>
                <Link
                  to={'/subject/' + summary.subject}
                  data-subject={summary.subject}
                  className="group flex min-h-12 items-center justify-between gap-3 rounded-btn border-2 border-rim bg-elevated px-3.5 py-2.5 font-display text-sm font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-rim bg-subject text-[color:var(--subject-on)]"
                    >
                      <SubjectIcon subject={summary.subject} className="h-4 w-4" />
                    </span>
                    {summary.name}
                    <span className="micro-label">{SUBJECT_CODES[summary.subject]}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-text">
                    {NOT_FOUND_COPY.openHub}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-100 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                    <span className="sr-only"> {SUBJECT_NAV_LABELS[summary.subject].label}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
