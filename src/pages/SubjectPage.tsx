import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronDown, Info, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import {
  COMMON_COPY,
  HUB_COPY,
  SECTION_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  SUBJECT_NAV_LABELS,
} from '@/content/copy';
import { getLabSummariesBySubject, getSubjectSummary, type SubjectSummary } from '@/data/syllabusIndex';
import type { LabSection } from '@/types';
import { cn } from '@/utils/cn';
import NotFoundPage from './NotFoundPage';

type SectionFilter = 'all' | LabSection;

function marksCell(marks: number | null, count?: number): string {
  if (marks === null) return HUB_COPY.notItemised;
  if (count && count > 1) return marks + ' × ' + count + ' = ' + marks * count;
  return String(marks);
}

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

/** Best-effort native fullscreen + landscape lock; unsupported browsers silently skip. */
function requestLandscapeFullscreen(): void {
  try {
    const request = document.documentElement.requestFullscreen?.();
    if (request) void request.catch(() => undefined);
  } catch {
    /* Navigation must never be blocked by fullscreen support. */
  }
  try {
    if (typeof screen !== 'undefined') {
      const orientation = screen.orientation as LockableOrientation | undefined;
      const lock = orientation?.lock?.('landscape');
      if (lock) void lock.catch(() => undefined);
    }
  } catch {
    /* iOS Safari and webviews reject orientation lock; ignore. */
  }
}

function SubjectHub({ summary }: { summary: SubjectSummary }) {
  const [section, setSection] = useState<SectionFilter>('all');
  const [query, setQuery] = useState('');

  const labs = useMemo(() => getLabSummariesBySubject(summary.subject), [summary.subject]);
  const { rubric } = summary;

  const pendingSubMarks =
    rubric.internalSplitStatus === 'pending_official_circular_verification' ||
    rubric.criteria.some((criterion) => !criterion.verified);

  const filterKeys: SectionFilter[] = ['all', ...summary.sectionOrder];
  const needle = query.trim().toLowerCase();

  const filteredLabs = useMemo(() => {
    if (!needle) {
      return section === 'all' ? labs : labs.filter((lab) => lab.section === section);
    }
    return labs.filter((lab) => {
      if (section !== 'all' && lab.section !== section) return false;
      return (
        lab.title.toLowerCase().includes(needle) || lab.id.toLowerCase().includes(needle)
      );
    });
  }, [labs, section, needle]);

  const hasActiveFilters = section !== 'all' || query.trim().length > 0;
  const clearFilters = () => {
    setSection('all');
    setQuery('');
  };

  return (
    <div data-subject={summary.subject} className="flex min-w-0 flex-col gap-8 pb-2 sm:gap-9">
      <div className="flex flex-col gap-3">
        <Link
          to="/"
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-btn px-1 font-display text-sm font-semibold text-ink-2 transition-colors hover:text-accent-text"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          {COMMON_COPY.backHome}
        </Link>

        {/* Subject header on canvas */}
        <header className="comic-card flex flex-col gap-3 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="subject">
              <SubjectIcon subject={summary.subject} className="h-3.5 w-3.5" />
              {SUBJECT_NAV_LABELS[summary.subject].label}
            </Badge>
            <span className="micro-label">Kerala DHSE higher secondary</span>
          </div>

          <div>
            <h1 className="font-display text-[clamp(2.1rem,4.6vw,3.1rem)] font-bold leading-[1.02] text-ink">
              {summary.name}
            </h1>
            <p className="mt-2 text-[15px] font-semibold leading-relaxed text-ink-2">
              {rubric.totalMarks} {HUB_COPY.marksUnit} · {labs.length} practicals
            </p>
          </div>
        </header>
      </div>

      {/* Experiment list */}
      <section aria-labelledby="experiments-heading" className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="experiments-heading" className="font-display text-xl font-bold text-ink">
            {HUB_COPY.experimentsTitle}
          </h2>
          <p className="mono-num text-xs font-semibold text-ink-2" aria-live="polite">
            {HUB_COPY.resultCount(filteredLabs.length, labs.length)}
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="relative w-full lg:max-w-[20rem]">
            <label htmlFor="lab-search" className="sr-only">
              {HUB_COPY.searchLabel}
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              id="lab-search"
              name="lab-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={HUB_COPY.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="min-h-12 w-full rounded-btn border-[2.5px] border-rim bg-card pl-10 pr-3.5 text-sm font-semibold text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-colors placeholder:font-medium placeholder:text-ink-3 focus:border-rim"
            />
          </div>

          <div
            role="group"
            aria-label={HUB_COPY.filterLabel}
            className="scrollbar-thin flex max-w-full flex-wrap gap-2"
          >
            {filterKeys.map((key) => {
              const active = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSection(key)}
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center rounded-full border-[2.5px] px-3.5 py-1.5 font-display text-xs font-semibold leading-snug transition-[box-shadow,background-color,border-color,color] duration-100',
                    active
                      ? 'border-rim bg-subject text-[color:var(--subject-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                      : 'border-line-strong bg-card text-ink-2 hover:border-rim hover:bg-elevated hover:text-ink',
                  )}
                >
                  {key === 'all' ? HUB_COPY.all : SECTION_LABELS[key].label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredLabs.length === 0 ? (
          <EmptyState
            icon={Search}
            title={HUB_COPY.noResultsTitle}
            text={HUB_COPY.noResultsText}
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  {HUB_COPY.clearFilters}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="comic-card overflow-hidden">
            <ul>
              {filteredLabs.map((lab, index) => (
                <li key={lab.id} className={index > 0 ? 'border-t-2 border-line' : undefined}>
                  <div className="flex flex-col gap-2.5 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="mono-num text-[11px] font-semibold leading-tight text-ink-3">
                          {lab.id}
                        </span>
                        <span className="text-xs font-semibold text-ink-2">
                          {SECTION_LABELS[lab.section].label}
                        </span>
                        <span className="mono-num text-xs font-semibold text-ink-2">
                          {lab.marks !== null ? lab.marks + ' ' + HUB_COPY.marksUnit : HUB_COPY.noMarks}
                        </span>
                        <Badge tone={STATUS_TONES[lab.status]} className="whitespace-nowrap">
                          {STATUS_LABELS[lab.status]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[15px] font-bold leading-snug text-ink">
                        {lab.title}
                      </p>
                    </div>
                    <Link
                      to={'/lab/' + lab.id}
                      onClick={requestLandscapeFullscreen}
                      className={buttonClasses({
                        variant: 'primary',
                        size: 'md',
                        className: 'min-h-11 w-full sm:w-auto sm:shrink-0',
                      })}
                    >
                      Start Experiment
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-xs font-semibold leading-relaxed text-ink-3">{HUB_COPY.poolHint}</p>
      </section>

      {/* DHSE marking scheme: collapsed-by-default accordion below the labs list */}
      <details className="comic-card min-w-0 overflow-hidden [&[open]_summary_svg]:rotate-180">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-display text-xl font-bold text-ink transition-colors hover:bg-elevated sm:px-5">
          <span id="rubric-heading">{HUB_COPY.rubricTitle}</span>
          <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
        </summary>

        <div className="flex min-w-0 flex-col gap-3 border-t-[2.5px] border-rim p-4 sm:p-5">
          <p className="text-xs font-semibold leading-relaxed text-ink-3">{HUB_COPY.rubricNote}</p>

          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{HUB_COPY.rubricTitle}</caption>
              <thead className="bg-subtle">
                <tr>
                  <th scope="col" className="border-b-[2.5px] border-rim px-3 py-2.5 text-left sm:px-4">
                    <span className="micro-label">{HUB_COPY.colComponent}</span>
                  </th>
                  <th
                    scope="col"
                    className="w-24 border-b-[2.5px] border-rim px-3 py-2.5 text-right sm:w-40 sm:px-4"
                  >
                    <span className="micro-label">{HUB_COPY.colMarks}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rubric.criteria.map((criterion) => (
                  <tr key={criterion.id} className="border-b-2 border-line last:border-b-0">
                    <th
                      scope="row"
                      className="px-3 py-3 text-left text-sm font-semibold leading-snug text-ink sm:px-4"
                    >
                      {criterion.label}
                    </th>
                    <td className="mono-num whitespace-nowrap px-3 py-3 text-right text-sm font-semibold text-ink sm:px-4">
                      {marksCell(criterion.marks, criterion.count)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-[2.5px] border-rim bg-subtle">
                  <th scope="row" className="px-3 py-3 text-left font-display text-sm font-bold text-ink sm:px-4">
                    {HUB_COPY.totalLabel}
                  </th>
                  <td className="mono-num px-3 py-3 text-right font-display text-base font-bold text-ink sm:px-4">
                    {rubric.totalMarks}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {pendingSubMarks ? (
            <p className="flex items-start gap-2 rounded-btn border-2 border-rim bg-mango px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[#1A1412]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[80ch]">{HUB_COPY.pendingNote}</span>
            </p>
          ) : null}
        </div>
      </details>
    </div>
  );
}

export default function SubjectPage() {
  const { subjectId } = useParams();
  const summary = getSubjectSummary(subjectId);
  if (!summary) return <NotFoundPage variant="subject" />;
  return <SubjectHub key={summary.subject} summary={summary} />;
}
