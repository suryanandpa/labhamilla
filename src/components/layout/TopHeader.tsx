import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Check, ChevronDown, Flame, Moon, Sun, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useRoast, useSfx, useTheme } from '@/app/AppProviders';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  COMMON_COPY,
  OFFLINE_COPY,
  SFX_COPY,
  SUBJECT_NAV_LABELS,
  THEME_COPY,
} from '@/content/copy';
import { ROAST_TIER_META, ROAST_TIERS, type RoastTier } from '@/data/roastCopy';
import { SUBJECT_SUMMARIES } from '@/data/syllabusIndex';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'inline-flex min-h-11 items-center rounded-full border-2 px-3.5 font-display text-sm font-semibold leading-none transition-all duration-100',
    isActive
      ? 'border-rim bg-subject text-[color:var(--subject-on)] shadow-[0_3px_0_var(--shadow-ink)]'
      : 'border-transparent text-ink-2 hover:border-rim hover:bg-card hover:text-ink',
  );
}

function aboutLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'inline-flex min-h-11 items-center rounded-full border-2 px-3.5 font-display text-sm font-semibold leading-none transition-all duration-100',
    isActive
      ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
      : 'border-transparent text-ink-2 hover:border-rim hover:bg-card hover:text-ink',
  );
}

const iconButtonClass =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn border-[2.5px] border-rim bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-all duration-100 hover:-translate-y-px hover:bg-elevated active:translate-y-[3px] active:shadow-[0_1px_0_var(--shadow-ink)]';

/**
 * Sticky cartoon header: chunky brand mark, inline nav (desktop), 3-tier Roast Dial,
 * persisted SFX Mute toggle and Light/Dark switch. Solid fills only (zero blur / glass).
 */
export function TopHeader({ online }: { online: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { muted, toggleMuted } = useSfx();
  const { tier, setTier } = useRoast();
  const [roastOpen, setRoastOpen] = useState(false);
  const roastContainerRef = useRef<HTMLDivElement | null>(null);
  const roastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const roastItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const themeLabel = theme === 'dark' ? THEME_COPY.toLight : THEME_COPY.toDark;
  const sfxLabel = muted ? SFX_COPY.unmute : SFX_COPY.mute;

  // Close Roast Dial menu on outside click or Escape key.
  useEffect(() => {
    if (!roastOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!roastContainerRef.current?.contains(event.target as Node)) {
        setRoastOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setRoastOpen(false);
        roastTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roastOpen]);

  // Focus active tier option when opening via click or keyboard.
  useEffect(() => {
    if (!roastOpen) return;
    const activeIndex = Math.max(0, ROAST_TIERS.indexOf(tier));
    roastItemRefs.current[activeIndex]?.focus();
  }, [roastOpen, tier]);

  const handleSelectTier = (next: RoastTier) => {
    setTier(next);
    playSfx('pop-bubble');
    setRoastOpen(false);
    roastTriggerRef.current?.focus();
  };

  const handleRoastMenuKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = ROAST_TIERS.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') nextIndex = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowUp') nextIndex = index === 0 ? last : index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = last;
    else if (event.key === 'Tab') {
      setRoastOpen(false);
      return;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    roastItemRefs.current[nextIndex]?.focus();
  };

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
          <NavLink to="/about" className={aboutLinkClass}>
            {COMMON_COPY.about}
          </NavLink>
        </nav>

        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          {!online ? (
            <Badge tone="warn" aria-label={OFFLINE_COPY.badge} className="hidden sm:inline-flex">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{OFFLINE_COPY.badge}</span>
            </Badge>
          ) : null}

          {/* 3-tier Roast Dial custom popover */}
          <div ref={roastContainerRef} className="relative">
            <button
              ref={roastTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={roastOpen}
              aria-controls={roastOpen ? 'roast-dial-menu' : undefined}
              aria-label={'Roast Dial: ' + ROAST_TIER_META[tier].label}
              title={ROAST_TIER_META[tier].hint}
              onClick={() => {
                playSfx('pop-bubble');
                setRoastOpen((prev) => !prev);
              }}
              className="inline-flex h-11 min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-btn border-[2.5px] border-rim bg-mango px-2.5 font-display text-[13px] font-bold leading-none text-[#1A1412] shadow-[0_3px_0_var(--shadow-ink)] transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-px hover:bg-mango-deep active:translate-y-[3px] active:shadow-[0_1px_0_var(--shadow-ink)] sm:px-3 sm:text-sm"
            >
              <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{ROAST_TIER_META[tier].short}</span>
              <span className="hidden sm:inline">{ROAST_TIER_META[tier].label}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 transition-transform duration-150',
                  roastOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>

            {roastOpen ? (
              <div
                id="roast-dial-menu"
                role="menu"
                aria-label="Roast Dial"
                className="comic-card anim-pop-in absolute right-0 z-50 mt-2 flex w-60 max-w-[calc(100vw-1.5rem)] flex-col gap-1 p-1.5"
              >
                {ROAST_TIERS.map((key, index) => {
                  const meta = ROAST_TIER_META[key];
                  const selected = key === tier;
                  return (
                    <button
                      key={key}
                      ref={(element) => {
                        roastItemRefs.current[index] = element;
                      }}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => handleSelectTier(key)}
                      onKeyDown={(event) => handleRoastMenuKeyDown(event, index)}
                      className={cn(
                        'flex min-h-11 w-full items-start justify-between gap-2 rounded-[10px] border-2 px-3 py-2 text-left transition-colors',
                        selected
                          ? 'border-rim bg-mango text-[#1A1412]'
                          : 'border-transparent bg-transparent text-ink hover:border-rim hover:bg-elevated',
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-sm font-bold leading-tight">
                          {meta.label}
                        </span>
                        <span
                          className={cn(
                            'mt-0.5 block text-xs font-semibold leading-snug',
                            selected ? 'text-[#3D312A]' : 'text-ink-2',
                          )}
                        >
                          {meta.hint}
                        </span>
                      </span>
                      {selected ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1412]" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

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
