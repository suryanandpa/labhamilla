import { useRef, type MouseEvent } from 'react';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';

/**
 * LabBuddy — inline procedural 2D SVG mascot (DESIGN.md v3.0 §6).
 * Budget: < 8 KB minified, zero images, warm-only palette. Chibi head:body ~1:2.2, warm skin #C88B5A,
 * white lab coat, #FFA559 bandana + badge, #1A1412 rounded strokes (4.5 outer / 2 inner).
 * Expressions are discrete swaps (steps(1)); nothing morphs.
 */

export type BuddyEyes = 'happy-arcs' | 'alert-dots' | 'deadpan-lids' | 'shock-wide' | 'closed-strain';
export type BuddyMouth = 'big-laugh' | 'o-gasp' | 'deadpan-dash' | 'wavy-frown' | 'grimace' | 'smirk';
export type BuddyMood =
  | 'idle'
  | 'happy'
  | 'coaching'
  | 'deadpan'
  | 'wrong'
  | 'shocked'
  | 'celebrate'
  | 'sleepy';

export interface BuddyFx {
  sweat?: boolean;
  question?: boolean;
  check?: boolean;
  shock?: boolean;
}

export interface LabBuddyProps {
  eyes?: BuddyEyes;
  mouth?: BuddyMouth;
  mood?: BuddyMood;
  fx?: BuddyFx;
  /** Rendered width in px; height follows the 120:150 viewBox. */
  size?: number;
  onClick?: () => void;
  /** Fired on every 5th tap (the Easter egg). LabBuddy also plays coconut-bonk itself. */
  onEasterEgg?: () => void;
  /** Calm idle bounce + blink (disabled in prefers-reduced-motion). */
  animate?: boolean;
  className?: string;
}

const INK = '#1A1412';
const SKIN = '#C88B5A';
const COAT = '#FFFFFF';
const ORANGE = '#FFA559';
const CREAM = '#FFF8F0';
const MANGO = '#FFD83B';
const PALM = '#1DB954';
const CORAL = '#FF884D';

const MOODS: Readonly<Record<BuddyMood, { eyes: BuddyEyes; mouth: BuddyMouth; fx: BuddyFx }>> = {
  idle: { eyes: 'alert-dots', mouth: 'smirk', fx: {} },
  happy: { eyes: 'happy-arcs', mouth: 'big-laugh', fx: {} },
  coaching: { eyes: 'alert-dots', mouth: 'smirk', fx: {} },
  deadpan: { eyes: 'deadpan-lids', mouth: 'deadpan-dash', fx: {} },
  wrong: { eyes: 'closed-strain', mouth: 'wavy-frown', fx: { sweat: true } },
  shocked: { eyes: 'shock-wide', mouth: 'o-gasp', fx: { shock: true, sweat: true } },
  celebrate: { eyes: 'happy-arcs', mouth: 'big-laugh', fx: { check: true } },
  sleepy: { eyes: 'deadpan-lids', mouth: 'o-gasp', fx: {} },
};

function Eyes({ state }: { state: BuddyEyes }) {
  switch (state) {
    case 'happy-arcs':
      return (
        <g fill="none" stroke={INK} strokeWidth="3.6">
          <path d="M41 45 Q48 36 55 45" />
          <path d="M65 45 Q72 36 79 45" />
        </g>
      );
    case 'alert-dots':
      return (
        <g>
          <circle cx="48" cy="43" r="4.6" fill={INK} />
          <circle cx="72" cy="43" r="4.6" fill={INK} />
          <circle cx="49.6" cy="41.4" r="1.5" fill={CREAM} />
          <circle cx="73.6" cy="41.4" r="1.5" fill={CREAM} />
        </g>
      );
    case 'deadpan-lids':
      return (
        <g>
          <path d="M42 43 a6 5.4 0 0 0 12 0 Z" fill={INK} />
          <path d="M66 43 a6 5.4 0 0 0 12 0 Z" fill={INK} />
          <path d="M40.5 42.4 H55.5 M64.5 42.4 H79.5" stroke={INK} strokeWidth="3.2" />
        </g>
      );
    case 'shock-wide':
      return (
        <g>
          <circle cx="48" cy="43" r="7" fill={CREAM} stroke={INK} strokeWidth="2.6" />
          <circle cx="72" cy="43" r="7" fill={CREAM} stroke={INK} strokeWidth="2.6" />
          <circle cx="48" cy="43" r="2.5" fill={INK} />
          <circle cx="72" cy="43" r="2.5" fill={INK} />
          <path d="M41 33.5 L54 35.5 M66 35.5 L79 33.5" stroke={INK} strokeWidth="2.4" fill="none" />
        </g>
      );
    case 'closed-strain':
      return (
        <g fill="none" stroke={INK} strokeWidth="3.4">
          <path d="M42 41 L48 45 L54 41" />
          <path d="M66 41 L72 45 L78 41" />
        </g>
      );
  }
}

function Mouth({ state }: { state: BuddyMouth }) {
  switch (state) {
    case 'big-laugh':
      return (
        <g>
          <path d="M47 53 Q60 73 73 53 Z" fill="#6B1D16" stroke={INK} strokeWidth="2.6" />
          <path d="M53 63 Q60 57 67 63 Q60 68 53 63 Z" fill={ORANGE} />
          <path d="M50 53 H70" stroke={CREAM} strokeWidth="2.4" />
        </g>
      );
    case 'o-gasp':
      return <ellipse cx="60" cy="59" rx="5.2" ry="6.6" fill="#6B1D16" stroke={INK} strokeWidth="2.4" />;
    case 'deadpan-dash':
      return <path d="M53 58 H67" stroke={INK} strokeWidth="3.4" fill="none" />;
    case 'wavy-frown':
      return <path d="M50 61 Q55 54.5 60 59 T70 58.5" stroke={INK} strokeWidth="3" fill="none" />;
    case 'grimace':
      return (
        <g>
          <rect x="49" y="53" width="22" height="9" rx="4" fill={CREAM} stroke={INK} strokeWidth="2.4" />
          <path d="M56.5 54 V61 M63.5 54 V61" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'smirk':
      return (
        <g fill="none" stroke={INK} strokeWidth="3">
          <path d="M52 57 Q61 63.5 69.5 54.5" />
          <path d="M69.5 54.5 L71.5 58.5" strokeWidth="2.2" />
        </g>
      );
  }
}

function Fx({ fx }: { fx: BuddyFx }) {
  return (
    <>
      {fx.sweat ? (
        <g>
          <path d="M95 20 q6.5 9.5 0 13 q-6.5 -3.5 0 -13 Z" fill={CREAM} stroke={INK} strokeWidth="2" />
          <path d="M95 24 q2.5 5 0 6.5" stroke="#FFE89E" strokeWidth="2" fill="none" />
          <path d="M104 34 q4.5 7 0 9.5 q-4.5 -2.5 0 -9.5 Z" fill="#FFE89E" stroke={INK} strokeWidth="2" />
        </g>
      ) : null}
      {fx.question ? (
        <g>
          <circle cx="101" cy="20" r="12.5" fill={MANGO} stroke={INK} strokeWidth="3" />
          <text
            x="101"
            y="26.2"
            textAnchor="middle"
            fontSize="17"
            fontWeight="700"
            fontFamily="Fredoka, Nunito, sans-serif"
            fill={INK}
          >
            ?
          </text>
        </g>
      ) : null}
      {fx.check ? (
        <g>
          <circle cx="101" cy="20" r="12.5" fill={PALM} stroke={INK} strokeWidth="3" />
          <path d="M95 20.5 L99.2 25 L107.5 15.5" fill="none" stroke={INK} strokeWidth="3.2" />
        </g>
      ) : null}
      {fx.shock ? (
        <g fill="none" strokeWidth="5">
          <path d="M15 26 L23 30 M19 14 L25 22 M8 40 L17 40" stroke={MANGO} />
          <path d="M105 44 L113 46 M109 33 L117 39 M99 50 L104 57" stroke={CORAL} />
        </g>
      ) : null}
    </>
  );
}

export function LabBuddy({
  eyes,
  mouth,
  mood = 'idle',
  fx,
  size = 96,
  onClick,
  onEasterEgg,
  animate = true,
  className,
}: LabBuddyProps) {
  const preset = MOODS[mood];
  const finalEyes = eyes ?? preset.eyes;
  const finalMouth = mouth ?? preset.mouth;
  const finalFx: BuddyFx = { ...preset.fx, ...fx };

  const taps = useRef(0);
  const resetTimer = useRef<number | null>(null);

  const interactive = Boolean(onClick || onEasterEgg);

  const handleTap = (event: MouseEvent) => {
    onClick?.();
    if (!onEasterEgg) return;
    taps.current += 1;
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => {
      taps.current = 0;
    }, 1800);
    if (taps.current >= 5) {
      taps.current = 0;
      playSfx('coconut-bonk');
      onEasterEgg();
    }
    if (interactive) event.stopPropagation();
  };

  const blinkable =
    animate && finalEyes !== 'deadpan-lids' && finalEyes !== 'closed-strain';

  const svg = (
    <svg
      viewBox="0 0 120 150"
      width={size}
      height={size * 1.25}
      role={interactive ? undefined : 'img'}
      aria-label={interactive ? undefined : 'Lab Buddy, your friendly lab mascot'}
      aria-hidden={interactive ? true : undefined}
      className={cn('overflow-visible select-none', animate && 'anim-mascot-idle', className)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Comic FX behind the body */}
      <Fx fx={finalFx} />

      {/* Arms / hands behind the coat */}
      <circle cx="25" cy="116" r="7.5" fill={SKIN} stroke={INK} strokeWidth="4.2" />
      <circle cx="95" cy="116" r="7.5" fill={SKIN} stroke={INK} strokeWidth="4.2" />

      {/* Shoes */}
      <rect x="40" y="136" width="17" height="10" rx="5" fill={INK} />
      <rect x="63" y="136" width="17" height="10" rx="5" fill={INK} />

      {/* Neck */}
      <rect x="52" y="64" width="16" height="13" fill={SKIN} stroke={INK} strokeWidth="4" />

      {/* White lab coat body */}
      <path
        d="M44 72 C35 76 31 86 31 100 L31 134 Q31 140 37 140 L83 140 Q89 140 89 134 L89 100 C89 86 85 76 76 72 Z"
        fill={COAT}
        stroke={INK}
        strokeWidth="4.5"
      />
      {/* Coat inner lines (2px) */}
      <path d="M52 72 L60 86 L68 72 M60 86 V140" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M38 108 H49 V120 H38" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="99" r="2.3" fill={ORANGE} stroke={INK} strokeWidth="1.8" />
      <circle cx="60" cy="112" r="2.3" fill={ORANGE} stroke={INK} strokeWidth="1.8" />
      <circle cx="60" cy="125" r="2.3" fill={ORANGE} stroke={INK} strokeWidth="1.8" />
      {/* Light-orange safety badge */}
      <rect x="70" y="91" width="13" height="11" rx="3" fill={ORANGE} stroke={INK} strokeWidth="2" />
      <path d="M76.5 93.5 V99.5 M73.5 96.5 H79.5" stroke={INK} strokeWidth="1.8" />

      {/* Ears */}
      <circle cx="30" cy="46" r="5.5" fill={SKIN} stroke={INK} strokeWidth="4" />
      <circle cx="90" cy="46" r="5.5" fill={SKIN} stroke={INK} strokeWidth="4" />

      {/* Head */}
      <circle cx="60" cy="42" r="29" fill={SKIN} stroke={INK} strokeWidth="4.5" />

      {/* Cheeks */}
      <ellipse cx="39" cy="51" rx="5" ry="3" fill={ORANGE} opacity="0.55" />
      <ellipse cx="81" cy="51" rx="5" ry="3" fill={ORANGE} opacity="0.55" />

      {/* Tousled hair */}
      <path
        d="M32 40 C29 20 44 10 60 10 C77 10 91 20 88 40 C82 32 75 29 69 25 C60 31 48 31 42 25 C38 30 34 34 32 40 Z"
        fill={INK}
      />

      {/* Light-orange bandana */}
      <path
        d="M33 35 Q60 25 87 35 L87 42 Q60 32 33 42 Z"
        fill={ORANGE}
        stroke={INK}
        strokeWidth="2.6"
      />
      <path d="M87 37 q9 0 11 9 q-8 0 -12 -4 Z" fill={ORANGE} stroke={INK} strokeWidth="2.4" />

      {/* Eyes: discrete steps(1) swaps */}
      <g className={blinkable ? 'anim-mascot-blink' : undefined}>
        <Eyes state={finalEyes} />
      </g>

      {/* Mouth: discrete swaps */}
      <Mouth state={finalMouth} />
    </svg>
  );

  if (!interactive) {
    return <span className={cn('inline-block shrink-0', className)}>{svg}</span>;
  }

  return (
    <button
      type="button"
      onClick={handleTap}
      aria-label="Lab Buddy, your lab mascot. Tap five times for a surprise."
      title="Tap Lab Buddy 5 times..."
      className={cn(
        'inline-block shrink-0 cursor-pointer rounded-2xl border-0 bg-transparent p-0 transition-transform duration-100 active:scale-95',
        className,
      )}
    >
      {svg}
    </button>
  );
}
