/**
 * Slide Info popover (MIT License) — author, license deed and Wikimedia source for every slide,
 * shared by the Virtual Microscope (bot-01/02/03) and the Timed Spotter (app-timed-spotter).
 *
 * Exam Test spoiler guard: while an Exam Test is active the specimen title, species name,
 * Wikimedia file name and source URL are stripped from the DOM. Author, license and deed stay
 * visible (license attribution is always required); full credits unlock right after submission.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { SlideManifestEntry } from './slideManifest';

export interface SlideInfoPopoverProps {
  slide?: SlideManifestEntry | null;
  /** True while specimen identity, species and source file must stay hidden (Exam Test or pre-check Guided). */
  examActive?: boolean;
  /** Explains why the specimen details are hidden; defaults to 'exam' to keep callers safe. */
  hideReason?: 'exam' | 'guided';
  className?: string;
}

const EXTERNAL_LINK_CLASS =
  'font-bold text-accent-text underline decoration-2 underline-offset-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text';

/** Popover showing exact slide credits with a keyboard-safe dialog and Exam Test guard. */
export function SlideInfoPopover({
  slide,
  examActive = false,
  hideReason = 'exam',
  className,
}: SlideInfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const panelId = id + '-slide-info-panel';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
  }, [open]);

  if (!slide) return null;

  const showSpecimen = !examActive;

  return (
    <div className={cn('relative flex flex-col items-start gap-2', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        aria-label={examActive ? 'Slide credits and license' : 'Slide info, credits and license'}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-btn border-[2.5px] border-rim bg-card px-3.5 py-2 font-display text-[13px] font-semibold leading-none text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-[transform,box-shadow,background-color] duration-100 hover:bg-elevated active:translate-y-[3px] active:shadow-none"
      >
        <Info className="h-4 w-4" aria-hidden="true" />
        Slide info
      </button>

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Slide credits and license"
          tabIndex={-1}
          className="w-full max-w-sm rounded-card border-[2.5px] border-rim bg-elevated p-3.5 text-left shadow-[0_4px_0_var(--shadow-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="micro-label">Slide credits</p>
            <button
              type="button"
              aria-label="Close slide info"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="-m-2 inline-flex h-11 w-11 items-center justify-center rounded-btn text-ink-2 hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {showSpecimen ? (
            <div className="mt-1">
              <p className="font-display text-sm font-bold leading-snug text-ink">{slide.title}</p>
              <p className="mt-0.5 text-xs font-semibold text-ink-2">
                {slide.species} · {slide.magnification}
              </p>
            </div>
          ) : (
            <p className="mt-1 rounded-btn border-2 border-rim bg-mango/30 px-2.5 py-2 text-xs font-semibold leading-relaxed text-ink">
              {hideReason === 'guided'
                ? 'Spotter hidden: specimen name, species and source file unlock after you check the answer. Author and license are shown throughout.'
                : 'Exam Test is running: specimen name, species and source file stay hidden until you submit. Author and license are shown throughout.'}
            </p>
          )}

          <dl className="mt-2.5 flex flex-col gap-1.5 border-t-2 border-line pt-2.5 text-xs leading-relaxed">
            <div className="flex flex-wrap gap-x-1.5">
              <dt className="font-bold text-ink">Author:</dt>
              <dd className="min-w-0 break-words font-semibold text-ink-2">{slide.author}</dd>
            </div>
            <div className="flex flex-wrap gap-x-1.5">
              <dt className="font-bold text-ink">License:</dt>
              <dd className="min-w-0 font-semibold text-ink-2">
                <a
                  href={slide.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={EXTERNAL_LINK_CLASS}
                >
                  {slide.license}
                </a>
                {' '}(opens the Creative Commons deed)
              </dd>
            </div>
            {showSpecimen ? (
              <>
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-bold text-ink">Wikimedia file:</dt>
                  <dd className="min-w-0 break-words font-semibold text-ink-2">
                    {slide.wikimediaFile}
                  </dd>
                </div>
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-bold text-ink">Source:</dt>
                  <dd className="min-w-0 break-words font-semibold text-ink-2">
                    <a
                      href={slide.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={EXTERNAL_LINK_CLASS}
                    >
                      Wikimedia Commons file page
                    </a>
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
