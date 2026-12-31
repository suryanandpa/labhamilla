/**
 * Procedural 2D SVG compound microscope + circular eyepiece field (MIT License).
 * Chunky #1A1412 ink outlines, warm metal palette, mango-gold lamp cone, zero blue.
 * The real stained micrograph is drawn lazily inside a clipped circular field; the coverslip
 * air-bubble ring only renders when Real Lab Mess-Ups produced one.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import type { SlideManifestEntry } from '@/apparatus/biology-shared';
import {
  OBJECTIVE_SPECS,
  normalizeObjective,
  type BubbleSpec,
  type MicroscopeHotspot,
  type MicroscopeState,
  type ObjectiveMagnification,
} from './engine';

export const MICROSCOPE_VIEWBOX = { width: 760, height: 560 } as const;
export const FIELD_CENTER = { x: 178, y: 176 } as const;
export const FIELD_RADIUS = 98 as const;
export const BEZEL_OUTER_RADIUS = 124 as const;
const BEZEL_INNER_RADIUS = 107 as const;

const IMAGE_BASE_WIDTH = 320;
const IMAGE_BASE_HEIGHT = 214;
const PAN_PIXEL_FACTOR = 0.6;
const CLIP_ID = 'microscope-field-clip';

const INK = T.ink;
const CREAM = T.cream;

export interface MicroscopeSvgProps {
  state: MicroscopeState;
  slide: SlideManifestEntry | null;
  imageUrl: string | null;
  imageError: boolean;
  bubble: BubbleSpec | null;
  examMode: boolean;
  /** True while Watch How drives the bench (visuals stay, interactions go quiet). */
  demoMode: boolean;
  focusLocked: boolean;
  hotspots: readonly MicroscopeHotspot[];
  activeHotspotId: string | null;
  onSelectHotspot: (hotspotId: string) => void;
  onPanChange: (x: number, y: number) => void;
  className?: string;
}

const OBJECTIVE_INDEX: Readonly<Record<ObjectiveMagnification, number>> = { 10: 0, 40: 1, 100: 2 };

function hotspotKeyDown(event: KeyboardEvent<SVGGElement>, activate: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    activate();
  }
}

/** Focus blur radius in SVG px: 0 inside tolerance, gently capped outside it. */
function defocusBlur(state: MicroscopeState): number {
  const spec = OBJECTIVE_SPECS[normalizeObjective(state.objective)];
  const deviation = Math.abs(
    (state.coarse - 50) * spec.coarseWeight + state.fine * spec.fineWeight,
  );
  if (deviation <= spec.focusTolerance) return 0;
  return Math.min(4.5, (deviation - spec.focusTolerance) * 0.22 + 0.6);
}

/** Normalised focus-meter fill (0–1): full at ideal, zero at twice tolerance. */
function focusBarFraction(state: MicroscopeState, locked: boolean): number {
  const spec = OBJECTIVE_SPECS[normalizeObjective(state.objective)];
  const deviation = Math.abs(
    (state.coarse - 50) * spec.coarseWeight + state.fine * spec.fineWeight,
  );
  const ratio = 1 - deviation / (2 * spec.focusTolerance);
  if (locked) return Math.max(0.55, Math.min(1, ratio));
  return Math.max(0.06, Math.min(0.55, ratio));
}

export function MicroscopeSvg({
  state,
  slide,
  imageUrl,
  imageError,
  bubble,
  examMode,
  demoMode,
  focusLocked,
  hotspots,
  activeHotspotId,
  onSelectHotspot,
  onPanChange,
  className,
}: MicroscopeSvgProps) {
  const objective = normalizeObjective(state.objective);
  const spec = OBJECTIVE_SPECS[objective];
  const activeIndex = OBJECTIVE_INDEX[objective];
  const locked = focusLocked;
  const loading = Boolean(slide) && !imageUrl && !imageError;
  const interactive = !demoMode;

  // Pointer drag on the field pans the mechanical stage (keyboard users get DragHandle + arrows in controls).
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const onFieldPointerDown = (event: PointerEvent<SVGCircleElement>) => {
    if (!interactive) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, panX: state.panX, panY: state.panY };
    setDragging(true);
  };
  const onFieldPointerMove = (event: PointerEvent<SVGCircleElement>) => {
    const start = dragRef.current;
    if (!interactive || !start) return;
    onPanChange(start.panX + (event.clientX - start.x) / 2, start.panY + (event.clientY - start.y) / 2);
  };
  const endFieldDrag = (event: PointerEvent<SVGCircleElement>) => {
    dragRef.current = null;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const brightnessRatio = Math.max(0, Math.min(1, (state.brightness - 65) / (135 - 65)));
  const lampOpacity = 0.2 + 0.4 * brightnessRatio;
  const blurPx = defocusBlur(state);
  const imageFilter = blurPx > 0.05 ? 'url(#microscope-defocus)' : undefined;

  const stageOffsetX = Math.round(state.panX * 0.28);
  const stageOffsetY = Math.round(state.panY * 0.08);
  const dimWash = Math.min(0.42, Math.max(0, (100 - state.brightness) / 35) * 0.5);
  const brightWash = Math.min(0.5, Math.max(0, (state.brightness - 100) / 35) * 0.5);

  const coarseAngle = (state.coarse / 100) * 300;
  const fineAngle = (state.fine / 10) * 150;
  const nosepieceRotation = -activeIndex * 120;

  const scale = spec.fieldScale;
  const imageTransform =
    'translate(' +
    (FIELD_CENTER.x - state.panX * PAN_PIXEL_FACTOR * scale).toFixed(2) +
    ' ' +
    (FIELD_CENTER.y - state.panY * PAN_PIXEL_FACTOR * scale).toFixed(2) +
    ') scale(' +
    scale.toFixed(3) +
    ') translate(' +
    -IMAGE_BASE_WIDTH / 2 +
    ' ' +
    -IMAGE_BASE_HEIGHT / 2 +
    ')';

  return (
    <div
      className={
        'relative w-full overflow-hidden rounded-card border-[2.5px] border-rim bg-card shadow-[0_4px_0_var(--shadow-ink)] ' +
        (className ?? '')
      }
    >
      <svg
        viewBox={'0 0 ' + MICROSCOPE_VIEWBOX.width + ' ' + MICROSCOPE_VIEWBOX.height}
        role="img"
        aria-label={
          examMode
            ? 'Virtual compound microscope and eyepiece field'
            : 'Virtual compound microscope showing ' +
              (slide ? slide.title : 'an empty stage') +
              ' at ' +
              spec.label +
              ' magnification'
        }
        className="block h-auto w-full select-none"
      >
        <defs>
          <clipPath id={CLIP_ID}>
            <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} />
          </clipPath>
          <filter id="microscope-defocus" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={blurPx.toFixed(2)} />
          </filter>
          <radialGradient id="microscope-vignette" cx="50%" cy="50%" r="50%">
            <stop offset="62%" stopColor="#1A1412" stopOpacity="0" />
            <stop offset="100%" stopColor="#1A1412" stopOpacity={locked ? 0.34 : 0.52} />
          </radialGradient>
          <radialGradient id="microscope-lamp-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={T.mango} stopOpacity={Math.min(1, lampOpacity + 0.15)} />
            <stop offset="100%" stopColor={T.mango} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ------------------------- Eyepiece field viewport ------------------------- */}
        <circle cx={FIELD_CENTER.x + 6} cy={FIELD_CENTER.y + 7} r={BEZEL_OUTER_RADIUS} fill={INK} />
        <circle
          cx={FIELD_CENTER.x}
          cy={FIELD_CENTER.y}
          r={BEZEL_OUTER_RADIUS}
          fill={T.metalChampagne}
          stroke={INK}
          strokeWidth={T.outerStroke}
        />
        <circle
          cx={FIELD_CENTER.x}
          cy={FIELD_CENTER.y}
          r={BEZEL_INNER_RADIUS}
          fill={T.metalSand}
          stroke={INK}
          strokeWidth={T.innerStroke + 0.5}
        />

        {/* Field contents clipped to the circular aperture */}
        <g clipPath={'url(#' + CLIP_ID + ')'}>
          <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} fill={T.sand} />

          {imageUrl ? (
            <g filter={imageFilter}>
              <image
                href={imageUrl}
                x="0"
                y="0"
                width={IMAGE_BASE_WIDTH}
                height={IMAGE_BASE_HEIGHT}
                preserveAspectRatio="xMidYMid slice"
                transform={imageTransform}
              />
            </g>
          ) : (
            /* Warm cream / sand skeleton placeholder (zero blue) while the lazy .webp loads */
            <g>
              <ellipse cx={148} cy={140} rx={46} ry={30} fill={T.elevated} opacity={0.9} />
              <ellipse cx={210} cy={196} rx={52} ry={34} fill={T.elevated} opacity={0.7} />
              <ellipse cx={140} cy={214} rx={38} ry={26} fill={T.metalLight} opacity={0.9} />
              <circle cx={166} cy={164} r={11} fill="none" stroke={T.metalShade} strokeWidth={3} />
              <circle cx={212} cy={202} r={9} fill="none" stroke={T.metalShade} strokeWidth={3} />
              {!slide || imageError ? (
                <text
                  x={FIELD_CENTER.x}
                  y={FIELD_CENTER.y + 46}
                  textAnchor="middle"
                  fill={INK}
                  fontSize="12.5"
                  fontWeight="700"
                  style={{ fontFamily: T.displayFont }}
                >
                  {imageError ? 'Slide image failed to load' : 'Pick a slide to load'}
                </text>
              ) : null}
            </g>
          )}

          {/* Lamp brightness wash: dim layers warm ink over the field, over-bright washes cream */}
          {dimWash > 0.01 ? (
            <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} fill={T.ink} opacity={dimWash} />
          ) : null}
          {brightWash > 0.01 ? (
            <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} fill={CREAM} opacity={brightWash} />
          ) : null}

          {/* Coverslip air-bubble ring (Real Lab Mess-Ups only) */}
          {bubble ? (
            <g data-air-bubble="true">
              <circle
                cx={FIELD_CENTER.x + bubble.x}
                cy={FIELD_CENTER.y + bubble.y}
                r={bubble.radius}
                fill={CREAM}
                fillOpacity={0.1}
                stroke={INK}
                strokeWidth={6.5}
              />
              <circle
                cx={FIELD_CENTER.x + bubble.x}
                cy={FIELD_CENTER.y + bubble.y}
                r={bubble.radius}
                fill="none"
                stroke={CREAM}
                strokeWidth={3.5}
              />
              <circle
                cx={FIELD_CENTER.x + bubble.x - bubble.radius * 0.34}
                cy={FIELD_CENTER.y + bubble.y - bubble.radius * 0.34}
                r={bubble.radius * 0.22}
                fill={T.mango}
                stroke={INK}
                strokeWidth={1.8}
              />
            </g>
          ) : null}

          {/* Soft vignette so the eyepiece edge reads as a real aperture */}
          <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} fill="url(#microscope-vignette)" />

          {/* Defocus bar while the image is outside the focus window (static, no spinner) */}
          {!locked && imageUrl ? (
            <g opacity={0.9}>
              <rect x={FIELD_CENTER.x - 34} y={FIELD_CENTER.y + 72} width={68} height={10} rx={5} fill={INK} opacity={0.5} />
              <rect
                x={FIELD_CENTER.x - 31}
                y={FIELD_CENTER.y + 75}
                width={Math.max(8, 62 * Math.max(0.12, 1 - blurPx / 5))}
                height={4}
                rx={2}
                fill={T.mango}
              />
            </g>
          ) : null}
        </g>

        {/* Aperture rim + focus-lock LED */}
        <circle cx={FIELD_CENTER.x} cy={FIELD_CENTER.y} r={FIELD_RADIUS} fill="none" stroke={INK} strokeWidth={T.outerStroke} />
        <circle
          cx={FIELD_CENTER.x + 88}
          cy={FIELD_CENTER.y - 88}
          r={13}
          fill={locked ? T.palm : T.alert}
          stroke={INK}
          strokeWidth={T.innerStroke + 0.5}
        />
        <circle cx={FIELD_CENTER.x + 84} cy={FIELD_CENTER.y - 92} r={3.4} fill={CREAM} opacity={0.9} />

        {/* Pointer-drag surface for stage panning (keyboard access lives in the controls row) */}
        <circle
          cx={FIELD_CENTER.x}
          cy={FIELD_CENTER.y}
          r={FIELD_RADIUS}
          fill="transparent"
          data-stage-drag-surface="true"
          onPointerDown={onFieldPointerDown}
          onPointerMove={onFieldPointerMove}
          onPointerUp={endFieldDrag}
          onPointerCancel={endFieldDrag}
          className={interactive ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'pointer-events-none'}
          style={{ touchAction: 'none' }}
        />

        {/* Magnification chip under the bezel */}
        <g>
          <rect
            x={FIELD_CENTER.x - 54}
            y={FIELD_CENTER.y + BEZEL_OUTER_RADIUS + 7}
            width={108}
            height={30}
            rx={15}
            fill={T.mango}
            stroke={INK}
            strokeWidth={T.innerStroke + 0.5}
          />
          <text
            x={FIELD_CENTER.x}
            y={FIELD_CENTER.y + BEZEL_OUTER_RADIUS + 26}
            textAnchor="middle"
            fill={INK}
            fontSize="14"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            {spec.label} · {locked ? 'Focused' : 'Blurry'}
          </text>
        </g>

        {/* ------------------------- Procedural compound microscope ------------------------- */}
        <g>
          {/* Hard comic ground shadow */}
          <ellipse cx={596} cy={520} rx={152} ry={17} fill={INK} />

          {/* Warm gold lamp cone between lamp and stage */}
          <path d="M 548 448 L 572 448 L 606 398 L 514 398 Z" fill={T.mango} opacity={lampOpacity} />
          <circle cx={560} cy={448} r={36} fill="url(#microscope-lamp-glow)" />

          {/* Base */}
          <rect x={442} y={452} width={290} height={60} rx={24} fill={INK} />
          <rect
            x={436}
            y={444}
            width={290}
            height={60}
            rx={24}
            fill={T.metalChampagne}
            stroke={INK}
            strokeWidth={T.outerStroke}
          />
          <rect x={456} y={462} width={250} height={10} rx={5} fill={T.metalLight} opacity={0.85} />

          {/* Pillar arm */}
          <rect x={644} y={148} width={42} height={304} rx={18} fill={INK} />
          <rect
            x={638}
            y={142}
            width={42}
            height={304}
            rx={18}
            fill={T.metalChampagne}
            stroke={INK}
            strokeWidth={T.outerStroke}
          />
          <path d="M 646 158 C 646 104 606 84 566 84" fill="none" stroke={INK} strokeWidth={30} strokeLinecap="round" />
          <path d="M 646 152 C 646 102 606 82 566 82" fill="none" stroke={T.metalChampagne} strokeWidth={23} strokeLinecap="round" />
          <path
            d="M 642 148 C 638 108 606 90 574 88"
            fill="none"
            stroke={T.metalLight}
            strokeWidth={5}
            strokeLinecap="round"
            opacity={0.9}
          />

          {/* Eyepiece + body tube */}
          <rect x={533} y={50} width={60} height={42} rx={12} fill={INK} />
          <rect x={522} y={40} width={60} height={42} rx={12} fill={T.accent} stroke={INK} strokeWidth={T.outerStroke} />
          <rect x={534} y={48} width={22} height={7} rx={3.5} fill={T.accentHover} />
          <rect x={517} y={90} width={80} height={196} rx={16} fill={INK} />
          <rect
            x={506}
            y={80}
            width={80}
            height={196}
            rx={16}
            fill={T.metalLight}
            stroke={INK}
            strokeWidth={T.outerStroke}
          />
          <rect x={518} y={96} width={10} height={160} rx={5} fill={CREAM} opacity={0.9} />
          <rect x={534} y={150} width={34} height={64} rx={9} fill={T.metalChampagne} stroke={INK} strokeWidth={T.innerStroke} />
          <text
            x={551}
            y={187}
            textAnchor="middle"
            fill={INK}
            fontSize="13"
            fontWeight="700"
            style={{ fontFamily: T.tickFont }}
          >
            {spec.label}
          </text>

          {/* Revolving nosepiece with three objectives (10× short, 40× medium, 100× long) */}
          <g transform={'rotate(' + nosepieceRotation + ' 552 304)'}>
            <circle cx={557} cy={309} r={47} fill={INK} />
            {[0, 1, 2].map((index) => {
              const objectiveValue = index === 0 ? 10 : index === 1 ? 40 : 100;
              const barrelLength = index === 0 ? 34 : index === 1 ? 50 : 64;
              const isActive = index === activeIndex;
              const angle = 90 + index * 120;
              return (
                <g key={objectiveValue} transform={'rotate(' + angle + ' 552 304)'}>
                  <rect x={542} y={304} width={28} height={barrelLength} rx={7} fill={INK} />
                  <rect
                    x={536}
                    y={300}
                    width={32}
                    height={barrelLength}
                    rx={7}
                    fill={isActive ? T.accentDeep : T.metalShade}
                    stroke={INK}
                    strokeWidth={T.outerStroke - 0.5}
                  />
                  <rect
                    x={533}
                    y={300 + barrelLength - 8}
                    width={38}
                    height={11}
                    rx={4}
                    fill={isActive ? T.mango : T.metalDeep}
                    stroke={INK}
                    strokeWidth={T.innerStroke}
                  />
                  <circle cx={552} cy={304} r={5} fill={CREAM} stroke={INK} strokeWidth={1.6} />
                </g>
              );
            })}
            <circle cx={552} cy={304} r={48} fill="none" stroke={INK} strokeWidth={T.outerStroke} />
            <circle
              cx={552}
              cy={304}
              r={39}
              fill="none"
              stroke={T.metalChampagne}
              strokeWidth={2}
              strokeDasharray="4 7"
            />
            <circle cx={552} cy={304} r={12} fill={T.mango} stroke={INK} strokeWidth={T.innerStroke + 0.5} />
          </g>

          {/* Nosepiece objective numbers (hidden in Exam Test like every other label) */}
          {!examMode ? (
            <g>
              <text x={606} y={380} textAnchor="middle" fill="var(--text-primary)" fontSize="13" fontWeight="700" style={{ fontFamily: T.displayFont }}>
                10×
              </text>
              <text x={618} y={264} textAnchor="middle" fill="var(--text-primary)" fontSize="13" fontWeight="700" style={{ fontFamily: T.displayFont }}>
                40×
              </text>
              <text x={490} y={256} textAnchor="middle" fill="var(--text-primary)" fontSize="13" fontWeight="700" style={{ fontFamily: T.displayFont }}>
                100×
              </text>
            </g>
          ) : null}

          {/* Mechanical stage (slides slightly with pan) */}
          <g transform={'translate(' + stageOffsetX + ' ' + stageOffsetY + ')'}>
            <rect x={460} y={403} width={214} height={22} rx={8} fill={INK} />
            <rect
              x={452}
              y={392}
              width={214}
              height={22}
              rx={8}
              fill={T.metalChampagne}
              stroke={INK}
              strokeWidth={T.outerStroke}
            />
            {/* Glass slide + coverslip */}
            <rect x={478} y={376} width={126} height={16} rx={5} fill={T.glassTint} stroke={INK} strokeWidth={T.innerStroke + 0.5} />
            <rect x={512} y={379} width={58} height={10} rx={3} fill={T.liquidPale} stroke={INK} strokeWidth={1.5} />
            <rect x={474} y={386} width={10} height={16} rx={3} fill={T.brass} stroke={INK} strokeWidth={1.6} />
            <rect x={598} y={386} width={10} height={16} rx={3} fill={T.brass} stroke={INK} strokeWidth={1.6} />
          </g>

          {/* Diaphragm + lamp housing */}
          <circle cx={560} cy={448} r={18} fill={INK} />
          <circle cx={560} cy={448} r={13} fill={T.mango} stroke={INK} strokeWidth={2} />
          <circle cx={555} cy={443} r={4} fill={CREAM} opacity={0.9} />

          {/* Coarse + fine focus knobs (notches rotate live with the sliders) */}
          <g>
            <circle cx={682} cy={404} r={25} fill={INK} />
            <circle cx={674} cy={396} r={25} fill={T.accent} stroke={INK} strokeWidth={T.outerStroke} />
            <line
              x1={674}
              y1={396}
              x2={674 + 18 * Math.cos((coarseAngle * Math.PI) / 180)}
              y2={396 + 18 * Math.sin((coarseAngle * Math.PI) / 180)}
              stroke={INK}
              strokeWidth={4}
              strokeLinecap="round"
            />
            <circle cx={674} cy={396} r={6} fill={T.mango} stroke={INK} strokeWidth={2} />

            <circle cx={677} cy={339} r={16} fill={INK} />
            <circle cx={674} cy={332} r={16} fill={T.mango} stroke={INK} strokeWidth={T.outerStroke - 1} />
            <line
              x1={674}
              y1={332}
              x2={674 + 11 * Math.cos(((fineAngle + 90) * Math.PI) / 180)}
              y2={332 + 11 * Math.sin(((fineAngle + 90) * Math.PI) / 180)}
              stroke={INK}
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          </g>

          {/* Focus meter on the base (mango while adjusting, palm when locked) */}
          <g>
            <rect x={434} y={496} width={124} height={30} rx={15} fill={INK} />
            <rect x={430} y={492} width={124} height={30} rx={15} fill={CREAM} stroke={INK} strokeWidth={T.innerStroke + 0.5} />
            <rect x={438} y={499} width={108} height={16} rx={8} fill={T.elevated} stroke={INK} strokeWidth={1.5} />
            <rect
              x={438}
              y={499}
              width={Math.max(8, 108 * focusBarFraction(state, locked))}
              height={16}
              rx={8}
              fill={locked ? T.palm : T.mango}
              stroke={INK}
              strokeWidth={1.5}
            />
          </g>
        </g>

        {/* Hotspot tags: completely stripped from the DOM during Exam Test */}
        {!examMode
          ? hotspots.map((hotspot) => {
              const active = hotspot.id === activeHotspotId;
              const activate = () => {
                if (!demoMode) onSelectHotspot(hotspot.id);
              };
              return (
                <g
                  key={hotspot.id}
                  role="button"
                  tabIndex={demoMode ? -1 : 0}
                  aria-label={demoMode ? hotspot.label : 'Study ' + hotspot.label}
                  aria-pressed={active}
                  data-hotspot-id={hotspot.id}
                  onClick={activate}
                  onKeyDown={(event) => hotspotKeyDown(event, activate)}
                  className={demoMode ? 'pointer-events-none' : 'cursor-pointer'}
                >
                  <HotspotTag x={hotspot.x} y={hotspot.y} label={hotspot.label} tone={active ? 'accent' : 'mango'} />
                </g>
              );
            })
          : null}
      </svg>

      {/* LabBuddy warm loading placeholder over the eyepiece field while the lazy .webp loads */}
      {loading ? (
        <div
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          style={{ left: '23.42%', top: '31.43%' }}
          aria-hidden="true"
        >
          <LabBuddy mood="coaching" size={62} animate />
        </div>
      ) : null}
    </div>
  );
}

/** Small chunky hotspot pill rendered inside the SVG (exam-stripped by the parent guard). */
function HotspotTag({
  x,
  y,
  label,
  tone,
}: {
  x: number;
  y: number;
  label: string;
  tone: 'mango' | 'accent';
}) {
  const fill = tone === 'accent' ? T.accent : T.mango;
  const width = Math.max(56, Math.round(label.length * 7.1 + 20));
  const height = 26;
  const rx = x - width / 2;
  const ry = y - height / 2;
  return (
    <g>
      <rect x={rx + 2} y={ry + 3} width={width} height={height} rx={13} fill={INK} />
      <rect x={rx} y={ry} width={width} height={height} rx={13} fill={fill} stroke={INK} strokeWidth={T.innerStroke + 0.5} />
      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={INK}
        fontSize="11.5"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {label}
      </text>
    </g>
  );
}
