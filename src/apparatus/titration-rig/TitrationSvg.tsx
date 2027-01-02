import { useId } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { MeniscusFill } from '@/apparatus/shared/MeniscusFill';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  BURETTE_CAPACITY_HUNDREDTHS,
  COLD_MAX_C,
  PIPETTE_VOLUME_ML,
  WARM_IDEAL_MAX_C,
  WARM_IDEAL_MIN_C,
  clampBurette,
  formatBuretteReading,
  remainingLiquidHundredths,
  type FlaskState,
} from './engine';
import { CHE_01_PRESET, type TitrationPreset } from './titrationPresets';

export interface TitrationSvgProps {
  /** Current burette reading (initial + delivered) in integer hundredths, 0..5000. */
  buretteReadingHundredths: number;
  /** True once the burette is filled and zeroed. */
  buretteFilled: boolean;
  /** True when the air bubble has been removed from the tip. */
  bubbleRemoved: boolean;
  /** Flow visual while dispensing: none, a single drop, or a thin stream. */
  dispenseKind: 'none' | 'drop' | 'stream';
  /** Oxalic acid has been pipetted into the flask. */
  oxalicAdded: boolean;
  /** Dilute H2SO4 has been added. */
  acidAdded: boolean;
  /** Flask temperature in degrees Celsius. */
  temperatureC: number;
  /** Flask colour state from the engine state machine. */
  flaskState: FlaskState;
  /** True while the flask is being swirled (shows swirl arcs). */
  swirled: boolean;
  /** Exam Test guard: hides CalloutTags, target glow and guided-only reading overlays. */
  examMode: boolean;
  /** Guided Practice coach highlight around the active bench step. */
  highlightTarget?: 'burette' | 'flask' | null;
  /** Reagent / meniscus / midpoint preset (defaults to che-01 KMnO4). */
  preset?: TitrationPreset;
  className?: string;
}

/* Scene geometry in the 440 x 520 viewBox. */
const VIEW_W = 440;
const VIEW_H = 520;
const BURETTE_X = 212;
const BURETTE_W = 36;
const BURETTE_TOP = 46;
const LIQUID_X = 219;
const LIQUID_W = 22;
const LIQUID_TOP = 66;
const LIQUID_H = 240;
const LIQUID_BOTTOM = LIQUID_TOP + LIQUID_H;
const FLASK_CX = 230;
const FLASK_BOTTOM = 470;
const TILE_TOP = 464;
const THERMO_X = 332;
const THERMO_TOP = 352;
const THERMO_BULB_Y = 454;
const THERMO_MAX_C = 100;
const THERMO_BULB_C = 20;
/** 5 mL graduation numerals that sit over the clamp jaws and need a cream backing chip. */
const CLAMP_JAW_NUMERALS: ReadonlySet<string> = new Set(['20', '25', '40', '45']);

/** Reading (hundredths) -> Y inside the burette liquid column. 0 mL at top, 50 mL at bottom. */
function readingToY(readingHundredths: number): number {
  const clamped = clampBurette(readingHundredths);
  return LIQUID_TOP + (clamped / BURETTE_CAPACITY_HUNDREDTHS) * LIQUID_H;
}

/** Temperature -> Y of the mercury column top on the thermometer. */
function tempToY(temperatureC: number): number {
  const clamped = Math.min(THERMO_MAX_C, Math.max(0, temperatureC));
  const fraction = (clamped - THERMO_BULB_C) / (THERMO_MAX_C - THERMO_BULB_C);
  const usable = THERMO_BULB_Y - THERMO_TOP;
  return THERMO_BULB_Y - Math.min(1, Math.max(0, fraction)) * usable;
}

/**
 * Procedural 2D SVG titration bench (DESIGN.md v3.0 Cartoon-Roast, ZERO BLUE):
 * retort stand with two clamps, 50 mL burette with preset liquid column (upper meniscus for
 * dark KMnO4, lower meniscus for colourless acidimetry/alkalimetry), stopcock, falling drop /
 * stream, 250 mL conical flask on a white tile, and a warm thermometer.
 * Every moving part is pure SVG; no raster assets.
 */
export function TitrationSvg({
  buretteReadingHundredths,
  buretteFilled,
  bubbleRemoved,
  dispenseKind,
  oxalicAdded,
  acidAdded,
  temperatureC,
  flaskState,
  swirled,
  examMode,
  highlightTarget = null,
  preset = CHE_01_PRESET,
  className,
}: TitrationSvgProps) {
  const uid = useId().replace(/:/g, '');
  const flaskClipId = 'flask-clip-' + uid;

  const reading = clampBurette(buretteReadingHundredths);
  const remaining = remainingLiquidHundredths(reading);
  const liquidLevel = buretteFilled ? remaining / BURETTE_CAPACITY_HUNDREDTHS : 0;
  const liquidTopY = readingToY(reading);
  const liquidBottomY = LIQUID_BOTTOM;

  const hasFlaskLiquid = oxalicAdded || acidAdded || reading > 0;
  const flaskFill = preset.flaskFills[flaskState];
  const liquidSurfaceY = oxalicAdded ? 434 : 442;
  const liquidIsOpaque = flaskState !== 'colourless' || preset.indicator.kind === 'methyl-orange';
  const meniscusTitle = preset.titrant.meniscusRead === 'upper' ? 'UPPER MENISCUS' : 'LOWER MENISCUS';

  const flaskHintText = oxalicAdded
    ? preset.flaskLabels[flaskState]
    : acidAdded
      ? (preset.requiresWarmth
          ? 'Acid added: pipette ' + PIPETTE_VOLUME_ML + ' mL oxalic acid'
          : 'Indicator added: pipette ' + PIPETTE_VOLUME_ML + ' mL ' + preset.ui.sentenceName)
      : 'Flask empty: pipette ' + preset.ui.sentenceName + ' next';

  const tempY = tempToY(temperatureC);
  const idealTopY = tempToY(WARM_IDEAL_MAX_C);
  const idealBottomY = tempToY(WARM_IDEAL_MIN_C);
  const tempLabel = Math.round(temperatureC) + ' °C';

  /* Burette graduation: every 0.5 mL tick, 1 mL medium tick, 5 mL labelled tick. */
  const buretteTicks: Array<{ h: number; y: number; len: number; major: boolean; label: string | null }> = [];
  for (let h = 0; h <= BURETTE_CAPACITY_HUNDREDTHS; h += 50) {
    const isMajor = h % 500 === 0;
    const isMedium = !isMajor && h % 100 === 0;
    buretteTicks.push({
      h,
      y: readingToY(h),
      len: isMajor ? 12 : isMedium ? 8 : 5,
      major: isMajor,
      label: isMajor ? String(h / 100) : null,
    });
  }

  return (
    <svg
      viewBox={'0 0 ' + VIEW_W + ' ' + VIEW_H}
      role="img"
      aria-label="Titration bench: burette clamped above a conical flask on a white tile with a thermometer"
      className={className}
      data-titration-svg="true"
      data-flask-state={flaskState}
    >
      <defs>
        <clipPath id={flaskClipId}>
          <path d="M 221 390 L 221 416 L 177 462 Q 175 466 181 466 L 279 466 Q 285 466 283 462 L 239 416 L 239 390 Z" />
        </clipPath>
      </defs>

      {/* Guided coach target halo: Mango Gold, strictly hidden in Exam Test */}
      {!examMode && highlightTarget === 'flask' ? (
        <ellipse cx={FLASK_CX} cy={430} rx="88" ry="74" fill="none" stroke={T.mango} strokeWidth="7" opacity="0.9" />
      ) : null}

      {/* ---------------------------- Retort stand --------------------------- */}
      <rect x="32" y="480" width="156" height="20" rx="10" fill={T.ink} />
      <rect x="24" y="470" width="156" height="20" rx="10" fill={T.metalSand} stroke={T.ink} strokeWidth={T.outerStroke} />
      <line x1="40" y1="478" x2="160" y2="478" stroke={T.metalLight} strokeWidth="3" strokeLinecap="round" />
      <rect x="86" y="70" width="16" height="404" rx="7" fill={T.metalChampagne} stroke={T.ink} strokeWidth={T.outerStroke} />
      <line x1="91" y1="86" x2="91" y2="452" stroke={T.metalLight} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="94" cy="62" r="12" fill={T.accent} stroke={T.ink} strokeWidth={T.outerStroke} />

      {/* Clamp arms + jaws (behind burette glass) */}
      {[170, 268].map((armY) => (
        <g key={'clamp-' + armY}>
          <rect x="100" y={armY} width="112" height="13" rx="6.5" fill={T.metalChampagne} stroke={T.ink} strokeWidth={T.innerStroke + 1.5} />
          <rect x="196" y={armY - 13} width="68" height="39" rx="11" fill={T.accent} stroke={T.ink} strokeWidth={T.outerStroke} />
          <circle cx="102" cy={armY + 6.5} r="9" fill={T.mango} stroke={T.ink} strokeWidth={T.innerStroke + 1} />
          <line x1="106" y1={armY + 6.5} x2="122" y2={armY + 6.5} stroke={T.ink} strokeWidth={T.innerStroke} strokeLinecap="round" />
        </g>
      ))}

      {/* ------------------------------ Burette ------------------------------ */}
      {!examMode && highlightTarget === 'burette' ? (
        <rect x="198" y="30" width="84" height="350" rx="20" fill="none" stroke={T.mango} strokeWidth="7" opacity="0.9" />
      ) : null}

      {/* Glass tube */}
      <rect x={BURETTE_X} y={BURETTE_TOP} width={BURETTE_W} height="280" rx="9" fill={T.card} stroke={T.ink} strokeWidth={T.outerStroke} />
      {/* Top lip */}
      <rect x={BURETTE_X - 9} y={BURETTE_TOP - 12} width={BURETTE_W + 18} height="14" rx="7" fill={T.metalChampagne} stroke={T.ink} strokeWidth={T.outerStroke} />

      {/* Preset titrant liquid column with preset meniscus direction (filled and not empty) */}
      {buretteFilled && liquidLevel > 0 ? (
        <MeniscusFill
          x={LIQUID_X}
          y={LIQUID_TOP}
          width={LIQUID_W}
          height={LIQUID_H}
          level={liquidLevel}
          meniscus={preset.titrant.meniscusRead}
          curveDepth={3.5}
          fillColor={preset.titrant.liquidHex}
          surfaceColor={preset.titrant.meniscusRimHex}
          showGuideLine={false}
          bottomRadius={3}
        />
      ) : null}

      {/* Graduation ticks inside the left glass edge: cream over dark liquid, ink over light/empty */}
      {buretteTicks.map((tick) => {
        const overLiquid = buretteFilled && tick.y >= liquidTopY && tick.y <= liquidBottomY;
        const stroke = overLiquid && preset.titrant.meniscusRead === 'upper' ? T.cream : T.ink;
        return (
          <g key={'bt-' + tick.h}>
            <line
              x1={BURETTE_X + 2}
              y1={tick.y}
              x2={BURETTE_X + 2 + tick.len}
              y2={tick.y}
              stroke={stroke}
              strokeWidth={tick.major ? 2.2 : 1.5}
              strokeLinecap="round"
            />
            {tick.label ? (
              <g>
                {/* Cream backing chip for numerals that cross the orange clamp jaws (y ~170 / ~268) */}
                {CLAMP_JAW_NUMERALS.has(tick.label) ? (
                  <rect
                    x={BURETTE_X - 24}
                    y={tick.y - 8.5}
                    width={20}
                    height={17}
                    rx={5}
                    fill={T.elevated}
                    stroke={T.ink}
                    strokeWidth={T.thinStroke}
                    data-numeral-chip={tick.label}
                  />
                ) : null}
                <text
                  x={BURETTE_X - 6}
                  y={tick.y + 4.2}
                  textAnchor="end"
                  fill={CLAMP_JAW_NUMERALS.has(tick.label) ? T.ink : 'var(--text-primary)'}
                  fontSize="12"
                  fontWeight="700"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick.label}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}

      {/* Burette reading pill (guided/demo only; exam shows no numeric hint overlay) */}
      {!examMode ? (
        <g data-burette-readout="true">
          <rect x="270" y="58" width="140" height="40" rx="12" fill={T.elevated} stroke={T.ink} strokeWidth={T.innerStroke + 0.5} />
          <text
            x="340"
            y="74"
            textAnchor="middle"
            fill={T.ink}
            fontSize="11.5"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            {meniscusTitle}
          </text>
          <text
            x="340"
            y="91"
            textAnchor="middle"
            fill={T.ink}
            fontSize="15"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {formatBuretteReading(reading)} mL
          </text>
        </g>
      ) : null}

      {/* Stopcock barrel + orange key */}
      <rect x={BURETTE_X - 8} y="324" width="68" height="20" rx="10" fill={T.metalChampagne} stroke={T.ink} strokeWidth={T.outerStroke} />
      <rect x="270" y="316" width="34" height="36" rx="12" fill={T.accentDeep} stroke={T.ink} strokeWidth={T.outerStroke} />
      <line x1="278" y1="334" x2="296" y2="334" stroke={T.mango} strokeWidth="4" strokeLinecap="round" />
      <circle cx="287" cy="334" r="4" fill={T.mango} stroke={T.ink} strokeWidth="1.8" />

      {/* Glass tip */}
      <path
        d="M 221 344 L 239 344 L 235 374 L 225 374 Z"
        fill={T.card}
        stroke={T.ink}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Air bubble in the tip while filled and not yet removed */}
      {buretteFilled && !bubbleRemoved ? (
        <circle
          cx="230"
          cy="358"
          r="5.5"
          fill={T.cream}
          stroke={T.ink}
          strokeWidth="2.2"
          data-bubble="true"
        />
      ) : null}

      {/* Falling stream / drop (preset warm deep tone, visible for colourless titrants too) */}
      {dispenseKind === 'stream' && buretteFilled ? (
        <rect
          x="228"
          y="346"
          width="4.5"
          height="34"
          rx="2.2"
          fill={preset.titrant.deepHex}
          stroke={T.ink}
          strokeWidth="1.4"
          data-dispense="stream"
        />
      ) : null}
      {dispenseKind === 'drop' && buretteFilled ? (
        <g className="motion-safe:animate-bounce" data-dispense="drop">
          <path
            d="M 230 380 Q 238 392 230 398 Q 222 392 230 380 Z"
            fill={preset.titrant.deepHex}
            stroke={T.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>
      ) : null}

      {/* ---------------------------- White tile ----------------------------- */}
      <ellipse cx={FLASK_CX} cy="492" rx="96" ry="9" fill={T.ink} opacity="0.22" />
      <rect x="142" y="484" width="176" height="18" rx="8" fill={T.sand} stroke={T.ink} strokeWidth={T.outerStroke} />
      <rect x="150" y={TILE_TOP} width="160" height="22" rx="8" fill={T.card} stroke={T.ink} strokeWidth={T.outerStroke} />
      <line x1="164" y1={TILE_TOP + 7} x2="212" y2={TILE_TOP + 7} stroke={T.sand} strokeWidth="2.5" strokeLinecap="round" />

      {/* --------------------------- Conical flask --------------------------- */}
      {!examMode && highlightTarget === 'flask' ? (
        <ellipse cx={FLASK_CX} cy={400} rx="44" ry="14" fill={T.mango} opacity="0.35" />
      ) : null}

      {/* Flask body glass */}
      <path
        d="M 217 390 L 217 416 L 173 462 Q 170 470 181 470 L 279 470 Q 290 470 287 462 L 243 416 L 243 390 Z"
        fill={T.card}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
        strokeLinejoin="round"
      />

      {/* Flask liquid (clipped to the inner cone) */}
      {hasFlaskLiquid ? (
        <g clipPath={'url(#' + flaskClipId + ')'}>
          <rect
            x="170"
            y={liquidSurfaceY}
            width="124"
            height={FLASK_BOTTOM - liquidSurfaceY}
            fill={flaskFill}
            data-flask-fill={flaskState}
          />
          {/* Surface line */}
          <line
            x1="172"
            y1={liquidSurfaceY}
            x2="288"
            y2={liquidSurfaceY}
            stroke={liquidIsOpaque ? preset.titrant.meniscusRimHex : T.glassEdge}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Warm glass shine on the liquid */}
          <path
            d="M 186 452 Q 190 440 200 430"
            fill="none"
            stroke={T.glassShine}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>
      ) : null}

      {/* Flask neck + glass lip */}
      <path
        d="M 217 384 L 217 414 M 243 384 L 243 414"
        stroke={T.ink}
        strokeWidth={T.outerStroke}
        strokeLinecap="round"
        fill="none"
      />
      <rect x="208" y="378" width="44" height="11" rx="5.5" fill={T.card} stroke={T.ink} strokeWidth={T.outerStroke} />
      {/* Glass shine on the body */}
      <path
        d="M 190 440 L 214 416"
        stroke={T.glassShine}
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M 196 446 L 204 438"
        stroke={T.glassEdge}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Swirl arcs around the flask (discrete swap, zero continuous animation) */}
      {swirled ? (
        <g data-swirl="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 160 424 Q 146 440 158 456" stroke={T.ink} strokeWidth="8" />
          <path d="M 160 424 Q 146 440 158 456" stroke={T.mango} strokeWidth="4" />
          <path d="M 161 457 l -8 -1 l 4 -7" stroke={T.ink} strokeWidth="4" />
          <path d="M 300 424 Q 314 440 302 456" stroke={T.ink} strokeWidth="8" />
          <path d="M 300 424 Q 314 440 302 456" stroke={T.mango} strokeWidth="4" />
          <path d="M 299 457 l 8 -1 l -4 -7" stroke={T.ink} strokeWidth="4" />
        </g>
      ) : null}

      {/* ---------------------------- Thermometer ---------------------------- */}
      <rect x={THERMO_X - 5} y={THERMO_TOP - 8} width="26" height="100" rx="13" fill={T.card} stroke={T.ink} strokeWidth={T.outerStroke} />
      <rect
        x={THERMO_X + 4}
        y={tempY}
        width="8"
        height={Math.max(4, THERMO_BULB_Y - tempY)}
        rx="4"
        fill={T.alert}
      />
      <circle cx={THERMO_X + 8} cy={THERMO_BULB_Y} r="14" fill={T.alert} stroke={T.ink} strokeWidth={T.outerStroke} />
      <circle cx={THERMO_X + 4} cy={THERMO_BULB_Y - 4} r="4" fill={T.mango} opacity="0.8" />
      <line x1={THERMO_X + 12} y1="374" x2={THERMO_X + 21} y2="374" stroke={T.ink} strokeWidth="2" strokeLinecap="round" />
      <line x1={THERMO_X + 12} y1="400" x2={THERMO_X + 21} y2="400" stroke={T.ink} strokeWidth="2" strokeLinecap="round" />
      <line x1={THERMO_X + 12} y1="428" x2={THERMO_X + 21} y2="428" stroke={T.ink} strokeWidth="2" strokeLinecap="round" />

      {/* Temperature readout pill: physical thermometer reading, safe in every mode */}
      <g data-thermo-readout="true">
        <rect x={THERMO_X - 24} y="320" width="64" height="24" rx="12" fill={T.elevated} stroke={T.ink} strokeWidth={T.innerStroke} />
        <text
          x={THERMO_X + 8}
          y="332"
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
        >
          {tempLabel}
        </text>
      </g>

      {/* Ideal 60-70 C bracket: guided/demo only, and only when the preset needs warming */}
      {!examMode && preset.requiresWarmth ? (
        <g data-temp-band="true">
          <rect
            x={THERMO_X + 27}
            y={idealTopY}
            width="6"
            height={idealBottomY - idealTopY}
            rx="3"
            fill={T.mango}
            stroke={T.ink}
            strokeWidth="1.8"
          />
          <text
            x={THERMO_X + 40}
            y={(idealTopY + idealBottomY) / 2}
            dominantBaseline="central"
            fill="var(--text-primary)"
            fontSize="12"
            fontWeight="700"
            style={{ fontFamily: T.tickFont }}
          >
            60-70
          </text>
        </g>
      ) : null}

      {/* Cold warning pill: guided/demo only, shows when acid is present but the flask is below 55 C.
          Sits in the free right column above the thermometer readout so it never touches the
          flask-hint pill (x 20..224), white tile, thermometer bulb or the burette highlight halo. */}
      {!examMode && preset.requiresWarmth && acidAdded && temperatureC < COLD_MAX_C ? (
        <g data-temp-warning="true">
          <rect x="244" y="278" width="190" height="26" rx="13" fill={T.elevated} stroke={T.ink} strokeWidth={T.innerStroke} />
          <text
            x="339"
            y="291"
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11.5"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            Too cold: warm to 60-70 C
          </text>
        </g>
      ) : null}

      {/* --------------------------- Guided callouts -------------------------- */}
      {/* examMode is passed to every CalloutTag, so exam DOM never contains them. */}
      <CalloutTag
        x={112}
        y={46}
        label={preset.titrant.meniscusLabel}
        targetX={230}
        targetY={Math.max(LIQUID_TOP, liquidTopY)}
        tone="mango"
        examMode={examMode}
      />
      <CalloutTag
        x={112}
        y={330}
        label="Stopcock"
        targetX={268}
        targetY={334}
        tone="accent"
        examMode={examMode}
      />
      <CalloutTag
        x={360}
        y={474}
        label="White tile"
        targetX={300}
        targetY={472}
        tone="cream"
        examMode={examMode}
      />

      {/* Guided flask state pill at the bottom-left (never in Exam Test) */}
      {!examMode ? (
        <g data-flask-hint="true">
          <rect x="14" y="490" width="412" height="26" rx="13" fill={T.elevated} stroke={T.ink} strokeWidth={T.innerStroke} />
          <text
            x="220"
            y="503.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11.5"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            {flaskHintText}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
