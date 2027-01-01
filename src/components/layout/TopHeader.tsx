import { Link, NavLink } from 'react-router-dom';
import { Moon, Sun, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useSfx, useTheme } from '@/app/AppProviders';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  COMMON_COPY,
  OFFLINE_COPY,
  SFX_COPY,
  SUBJECT_NAV_LABELS,
  THEME_COPY,
} from '@/content/copy';
import { SUBJECT_SUMMARIES } from '@/data/syllabusIndex';
import { cn } from '@/utils/cn';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'inline-flex min-h-11 items-center rounded-full border-2 px-3.5 font-display text-sm font-semibold leading-none transition-[box-shadow,background-color,border-color,color] duration-100',
    isActive
      ? 'border-rim bg-subject text-[color:var(--subject-on)] shadow-[0_3px_0_var(--shadow-ink)]'
      : 'border-transparent text-ink-2 hover:border-rim hover:bg-card hover:text-ink',
  );
}

const iconButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn border-[2.5px] border-rim bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px hover:bg-elevated active:translate-y-[3px] active:shadow-[0_1px_0_var(--shadow-ink)]';

/**
 * Sticky cartoon header: chunky brand mark, inline nav (desktop), persisted SFX Mute toggle
 * and Light/Dark switch. Solid fills only (zero blur / glass).
 */
export function TopHeader({ online }: { online: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { muted, toggleMuted } = useSfx();
  const themeLabel = theme === 'dark' ? THEME_COPY.toLight : THEME_COPY.toDark;
  const sfxLabel = muted ? SFX_COPY.unmute : SFX_COPY.mute;

  return (
    <header className="sticky top-0 z-40 border-b-[2.5px] border-rim bg-canvas">
      <div className="page-container flex min-h-[var(--header-height)] items-center justify-between gap-2 py-2">
        <Link
          to="/"
          className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-btn"
          aria-label={COMMON_COPY.brandName}
        >
          <BrandLogo />
          <span className="hidden truncate font-display text-lg font-bold leading-none tracking-[-0.01em] text-ink min-[420px]:inline">
            {COMMON_COPY.brandName}
          </span>
        </Link>

        <nav
          aria-label={COMMON_COPY.primaryNavLabel}
          className="hidden min-w-0 items-center gap-1 lg:flex"
        >
          {SUBJECT_SUMMARIES.map((summary) => (
            <NavLink
              key={summary.subject}
              to={'/subject/' + summary.subject}
              data-subject={summary.subject}
              className={navLinkClass}
            >
              {SUBJECT_NAV_LABELS[summary.subject].label}
            </NavLink>
          ))}
        </nav>

        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          {!online ? (
            <Badge tone="warn" aria-label={OFFLINE_COPY.badge} className="hidden sm:inline-flex">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{OFFLINE_COPY.badge}</span>
            </Badge>
          ) : null}

          <button
            type="button"
            onClick={toggleMuted}
            aria-label={sfxLabel}
            aria-pressed={muted}
            title={sfxLabel}
            className={cn(iconButtonClass, muted && 'bg-subtle text-ink-2')}
          >
            {muted ? (
              <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className={iconButtonClass}
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px] text-mango" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
