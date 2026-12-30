import { NavLink } from 'react-router-dom';
import { House } from 'lucide-react';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { COMMON_COPY, SUBJECT_NAV_LABELS } from '@/content/copy';
import { SUBJECT_SUMMARIES } from '@/data/syllabusIndex';
import { cn } from '@/utils/cn';

function bottomLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-btn border-2 px-0.5 py-1.5 text-center font-display text-[11px] font-semibold leading-tight transition-colors',
    isActive
      ? 'border-rim bg-subject text-[color:var(--subject-on)] shadow-[0_2px_0_var(--shadow-ink)]'
      : 'border-transparent text-ink-2 hover:bg-subtle hover:text-ink',
  );
}

/** Mobile bottom dock (below 768px): Home plus the four subject modules. Solid, chunky, zero blur. */
export function BottomNav() {
  return (
    <nav
      aria-label={COMMON_COPY.mobileNavLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t-[2.5px] border-rim bg-card md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid h-[var(--bottom-nav-height)] max-w-lg grid-cols-5 gap-1 px-1.5 py-1.5">
        <NavLink to="/" end className={bottomLinkClass}>
          <House className="h-[18px] w-[18px]" aria-hidden="true" />
          <span className="max-w-full truncate">{COMMON_COPY.home}</span>
        </NavLink>
        {SUBJECT_SUMMARIES.map((summary) => (
          <NavLink
            key={summary.subject}
            to={'/subject/' + summary.subject}
            data-subject={summary.subject}
            className={bottomLinkClass}
          >
            <SubjectIcon subject={summary.subject} />
            <span className="max-w-full truncate">
              {SUBJECT_NAV_LABELS[summary.subject].short}
            </span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
