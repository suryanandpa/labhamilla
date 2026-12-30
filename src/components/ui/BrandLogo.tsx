import { useState } from 'react';
import { cn } from '@/utils/cn';

// Injected by vite.config.ts (build/dev-time detection of public/logo.svg -> public/logo.png).
// Null means no custom file has been dropped in yet: render the chunky flask fallback directly
// so there is never a broken image icon and never a 404 request in the console.
declare const __CUSTOM_LOGO__: string | null;

const CUSTOM_LOGO: string | null = typeof __CUSTOM_LOGO__ === 'string' ? __CUSTOM_LOGO__ : null;

/** Original chunky cartoon flask mark (MIT): #1A1412 outlines, light-orange face, warm-only palette. */
function FlaskFallback({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn('h-full w-full', className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="5" y="6" width="39" height="39" rx="13" fill="#1A1412" />
      <rect
        x="2.5"
        y="2.5"
        width="39"
        height="39"
        rx="13"
        fill="#FFA559"
        stroke="#1A1412"
        strokeWidth="3"
      />
      <path
        d="M18.5 10.5h8v8.8l7 11.8a4 4 0 0 1-3.4 6H14.9a4 4 0 0 1-3.4-6l7-11.8v-8.8Z"
        fill="#FFFFFF"
        stroke="#1A1412"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M14.4 26.6c3.5-1.8 6.2.8 9.6.2 2.6-.5 4.6-.2 6.4.8l2.3 3.8a1.6 1.6 0 0 1-1.4 2.4H13.1a1.6 1.6 0 0 1-1.4-2.4l2.7-4.8Z"
        fill="#FFA559"
        stroke="#1A1412"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect
        x="16.5"
        y="7.6"
        width="12"
        height="4.4"
        rx="2.2"
        fill="#FFA559"
        stroke="#1A1412"
        strokeWidth="2.6"
      />
      <circle cx="21.4" cy="32" r="1.8" fill="#FFF8F0" />
      <circle cx="26.6" cy="29.5" r="1.2" fill="#FFF8F0" />
      <circle cx="13.4" cy="13.4" r="2.3" fill="#FFD83B" stroke="#1A1412" strokeWidth="2" />
    </svg>
  );
}

/**
 * Single-source brand mark. If the Director drops public/logo.svg (or logo.png), the build
 * injects its path and it renders here everywhere; otherwise the cartoon flask fallback shows.
 */
export function BrandLogo({ className }: { className?: string }) {
  const [customFailed, setCustomFailed] = useState(false);
  const showCustom = CUSTOM_LOGO !== null && !customFailed;

  return (
    <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center', className)}>
      {showCustom ? (
        <img
          src={CUSTOM_LOGO}
          alt=""
          width={40}
          height={40}
          className="h-full w-full rounded-[12px] object-contain"
          onError={() => setCustomFailed(true)}
        />
      ) : (
        <FlaskFallback />
      )}
    </span>
  );
}
