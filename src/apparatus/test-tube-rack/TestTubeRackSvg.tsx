import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { RACK_PALETTE_ADDITIONS as PA } from './engine';
import { TTR_PALETTE as P } from './saltAnalysisPresets';

export interface TestTubeRackSvgProps {
  /** Station currently shown on the bench (reagent/test selector). */
  activeStationId: string | null;
  /** True only after the active station has been performed; outcome glyphs wait for it. */
  performed: boolean;
  /** Instrument output text for the performed active station (never an inference). */
  observation: string | null;
  /** True once the clear aqueous solution is ready. */
  solutionPrepared: boolean;
  /** Literal fill of the given-salt solid (pale-blue-ish for copper salts, cream otherwise). */
  saltSolidHex: string;
  /** Exam Test guard: hides every CalloutTag. */
  examMode: boolean;
  className?: string;
  /** Optional per-preset reagent bottle labels (defaults to the salt reagent rows). */
  bottleRows?: { top: readonly string[]; bottom: readonly string[] };
  /** Label on the given-sample bottle (defaults to 'Given salt'). */
  givenBottleLabel?: string;
}

const VIEW_W = 640;
const VIEW_H = 500;

const TOP_ROW = [
  'Dilute HCl',
  'Conc. H₂SO₄',
  'BaCl₂',
  'AgNO₃',
  'Lime water',
  'FeSO₄',
];
const BOTTOM_ROW = ['NaOH', 'NH₄Cl', 'NH₄OH', '(NH₄)₂CO₃', '(NH₄)₂HPO₄', 'H₂S'];

const DEFAULT_BOTTLE_ROWS = { top: TOP_ROW, bottom: BOTTOM_ROW };
const DEFAULT_GIVEN_LABEL = 'Given salt';

const BOTTLE_X = [58, 162, 266, 370, 474, 578];

/** Preset-lab stations where the burner heats the working tube. */
const HEATING_STATION_IDS: ReadonlySet<string> = new Set([
  'ttr-stn-conc-h2so4',
  'ttr-stn-zero-group',
  'ttr-org-stn-isocyanide',
  'ttr-org-stn-fehling',
  'ttr-bio-stn-benedict',
  'ttr-urn-stn-heat-coagulation',
  'ttr-urn-stn-rothera',
]);

interface OutcomeFlags {
  effervescence: boolean;
  brisk: boolean;
  milky: boolean;
  ppt: boolean;
  pptFill: string;
  pptRing: boolean;
  fumes: boolean;
  fumeFill: string;
  brownRing: boolean;
  smell: boolean;
  deepBlue: boolean;
  whitePpt: boolean;
  /** Preset-lab outcome patterns (classic test colours rendered as warm / neutral tones). */
  violetSwatch: boolean;
  orangeDye: boolean;
  orangeRedDye: boolean;
  orangeRedPpt: boolean;
  silverMirror: boolean;
  pinkSchiff: boolean;
  brickRed: boolean;
  blueBlack: boolean;
  purpleRing: boolean;
  sulphurSink: boolean;
  litmusRed: boolean;
  benzidineBlue: boolean;
  cloudy: boolean;
  paleYellow: boolean;
}

/** Pure display derivation from the instrument output text (never rendered before performing). */
function outcomeFlags(observation: string): OutcomeFlags {
  const obs = observation;
  const effervescence = /effervescence/i.test(obs) && !/no effervescence/i.test(obs);
  const milky = /turn(s)? milky/i.test(obs);
  const ppt = /precipitate/i.test(obs) && !/^No precipitate/i.test(obs);
  const fumes = /fumes/i.test(obs);
  const black = /black precipitate/i.test(obs);
  const paleBlue = /pale-blue precipitate/i.test(obs);
  const gelatinous = /gelatinous/i.test(obs);
  const crystalline = /crystalline/i.test(obs);
  const violetSwatch = /violet-purple|Violet colour/i.test(obs);
  const orangeRedDye = /Orange-red dye/i.test(obs);
  const orangeDye = /Orange dye/i.test(obs);
  const orangeRedPpt = /Orange-red precipitate/i.test(obs);
  const silverMirror = /silver mirror/i.test(obs);
  const pinkSchiff = /pink with Schiff/i.test(obs);
  const brickRed = /Brick-red/i.test(obs) || /Red-brown precipitate/i.test(obs);
  const blueBlack = /blue-black/i.test(obs);
  const purpleRing = /Purple ring/i.test(obs) && !/^No purple ring/i.test(obs);
  const sulphurSink = /sink/i.test(obs);
  const litmusRed = /turns red/i.test(obs);
  const benzidineBlue = /Blue \/ blue-green/i.test(obs);
  const cloudy = /turbid|coagulum/i.test(obs) && !/^No turbidity/i.test(obs);
  const paleYellow = /^Pale yellow/i.test(obs);
  return {
    effervescence,
    brisk: /Brisk effervescence/i.test(obs),
    milky,
    ppt,
    pptFill: brickRed
      ? PA.brickPpt
      : blueBlack
        ? P.blackPpt
        : orangeRedPpt
          ? PA.dyeOrange
          : black
            ? P.blackPpt
            : paleBlue
              ? P.paleMistPpt
              : gelatinous || crystalline
                ? P.gelatinousPpt
                : P.whitePpt,
    pptRing: /brown ring/i.test(obs),
    fumes,
    fumeFill: /Reddish-brown/i.test(obs) ? P.brownFume : P.warmFume,
    brownRing: /brown ring/i.test(obs),
    smell: /smell/i.test(obs) && !/no (?:characteristic |abnormal )?smell/i.test(obs),
    deepBlue: /Deep blue/i.test(obs),
    whitePpt: /white precipitate/i.test(obs) && !black && !paleBlue,
    violetSwatch,
    orangeDye,
    orangeRedDye,
    orangeRedPpt,
    silverMirror,
    pinkSchiff,
    brickRed,
    blueBlack,
    purpleRing,
    sulphurSink,
    litmusRed,
    benzidineBlue,
    cloudy,
    paleYellow,
  };
}

/** Fits a bottle label inside its plate: scales the font down, then shortens at a word boundary. */
export function fitRackLabel(
  label: string,
  maxWidth: number,
  maxFont: number,
  minFont: number,
): { text: string; fontSize: number } {
  const clean = String(label ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length === 0) return { text: '', fontSize: maxFont };
  const raw = maxWidth / (clean.length * 0.6);
  if (raw >= minFont) {
    return { text: clean, fontSize: Math.min(maxFont, Math.floor(raw * 10) / 10) };
  }
  const maxChars = Math.max(3, Math.floor(maxWidth / (minFont * 0.6)));
  const cut = clean.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const keepWholeWord = lastSpace >= Math.ceil((maxChars - 1) * 0.6);
  const base = keepWholeWord ? cut.slice(0, lastSpace) : cut;
  return { text: base.replace(/[\s.,;:-]+$/, '') + '…', fontSize: minFont };
}

function ReagentBottle({ x, top, label }: { x: number; top: number; label: string }) {
  const bodyW = 62;
  const bodyH = 64;
  const fitted = fitRackLabel(label, 52, 10.5, 7.6);
  return (
    <g data-ttr-reagent-label="true">
      <rect x={x - bodyW / 2 + 2} y={top + 3} width={bodyW} height={bodyH} rx={8} fill={P.ink} />
      <rect
        x={x - bodyW / 2}
        y={top}
        width={bodyW}
        height={bodyH}
        rx={8}
        fill={P.glass}
        stroke={P.ink}
        strokeWidth={3}
      />
      <rect x={x - 10} y={top - 15} width={20} height={17} fill={P.glass} stroke={P.ink} strokeWidth={2.5} />
      <rect x={x - 13} y={top - 22} width={26} height={8} rx={3} fill={P.chemistryAmber} stroke={P.ink} strokeWidth={2.5} />
      <rect
        x={x - 28}
        y={top + 20}
        width={56}
        height={22}
        rx={4}
        fill={P.card}
        stroke={P.ink}
        strokeWidth={2}
      />
      <text
        x={x}
        y={top + 35}
        textAnchor="middle"
        fontSize={fitted.fontSize}
        fontWeight={700}
        fill={P.ink}
        style={{ fontFamily: T.tickFont }}
      >
        {fitted.text}
      </text>
    </g>
  );
}

function WavyPlume({ cx, topY, color, count }: { cx: number; topY: number; color: string; count: number }) {
  const paths = [];
  for (let i = 0; i < count; i += 1) {
    const dx = (i - (count - 1) / 2) * 12;
    const y = topY - i * 2;
    paths.push(
      <path
        key={i}
        d={
          'M ' +
          (cx + dx) +
          ' ' +
          y +
          ' q -5 -8 0 -16 q 5 -8 0 -16'
        }
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeLinecap="round"
        opacity={0.85}
      />,
    );
  }
  return <g>{paths}</g>;
}

function PrecipitateDots({ cx, bottomY, fill }: { cx: number; bottomY: number; fill: string }) {
  const dots = [
    { dx: -7, dy: -6, r: 4 },
    { dx: 2, dy: -10, r: 4.5 },
    { dx: 8, dy: -4, r: 3.5 },
    { dx: -2, dy: -20, r: 3.5 },
    { dx: 6, dy: -18, r: 3 },
  ];
  return (
    <g>
      {dots.map((dot, index) => (
        <circle
          key={index}
          cx={cx + dot.dx}
          cy={bottomY + dot.dy}
          r={dot.r}
          fill={fill}
          stroke={P.glassEdge}
          strokeWidth={1.2}
        />
      ))}
    </g>
  );
}

/**
 * Procedural 2D SVG wet-lab bench (zero-blue warm palette, chunky ink outlines):
 * reagent shelf of labelled bottles, wooden test tube rack with test tubes, burner with
 * warm flame, delivery tube into the lime-water tube, gas bubbles, precipitate dot-clusters,
 * fume plumes, smell squiggles, watch glass and the given-salt bottle ('Given salt' only).
 */
export function TestTubeRackSvg({
  activeStationId,
  performed,
  observation,
  solutionPrepared,
  saltSolidHex,
  examMode,
  className,
  bottleRows = DEFAULT_BOTTLE_ROWS,
  givenBottleLabel = DEFAULT_GIVEN_LABEL,
}: TestTubeRackSvgProps) {
  const flags = performed && observation ? outcomeFlags(observation) : null;
  const isSaltStation = activeStationId !== null && activeStationId.startsWith('ttr-stn-');
  const heatingActive =
    Boolean(flags) &&
    ((isSaltStation && (Boolean(flags?.fumes) || Boolean(flags?.smell))) ||
      HEATING_STATION_IDS.has(activeStationId ?? ''));
  const showDelivery =
    Boolean(flags) &&
    isSaltStation &&
    (Boolean(flags?.effervescence) ||
      Boolean(flags?.milky) ||
      activeStationId === 'ttr-stn-lime-water' ||
      activeStationId === 'ttr-stn-anion-confirm');
  const limeMilky = Boolean(flags?.milky);
  const workingFill = !solutionPrepared
    ? P.card
    : flags?.deepBlue
      ? P.deepSlate
      : flags?.blueBlack
        ? P.blackPpt
        : flags?.orangeRedDye
          ? PA.dyeOrangeDeep
          : flags?.orangeDye
            ? PA.dyeOrange
            : flags?.violetSwatch
              ? PA.dyeOrangeDeep
              : flags?.benzidineBlue
                ? P.deepSlate
                : flags?.pinkSchiff
                  ? PA.warmRose
                  : flags?.brickRed
                    ? PA.brickPpt
                    : flags?.silverMirror
                      ? PA.silverMirror
                      : flags?.paleYellow
                        ? P.liquidAmber
                        : P.liquidClear;
  const cloudFill = flags?.benzidineBlue ? P.deepSlate : P.gelatinousPpt;
  const givenFitted = fitRackLabel(givenBottleLabel, 74, 11, 8);

  const workX = 185;
  const limeX = 275;
  const tubeTop = 286;
  const tubeBottom = 420;
  const liquidTop = 352;

  return (
    <svg
      viewBox={'0 0 ' + VIEW_W + ' ' + VIEW_H}
      role="img"
      aria-label="Test tube rack and reagent bench"
      className={className}
    >
      {/* Bench surface */}
      <rect x={16} y={436} width={608} height={50} rx={10} fill={P.benchTop} stroke={P.ink} strokeWidth={4.5} />
      <rect x={20} y={440} width={600} height={10} rx={4} fill={P.card} opacity={0.5} />

      {/* Reagent shelves */}
      <rect x={16} y={106} width={608} height={8} rx={4} fill={P.benchRim} stroke={P.ink} strokeWidth={2.5} />
      <rect x={16} y={262} width={608} height={8} rx={4} fill={P.benchRim} stroke={P.ink} strokeWidth={2.5} />
      {bottleRows.top.map((label, index) => (
        <ReagentBottle key={label + '-' + index} x={BOTTLE_X[index]} top={28} label={label} />
      ))}
      {bottleRows.bottom.map((label, index) => (
        <ReagentBottle key={label + '-' + index} x={BOTTLE_X[index]} top={166} label={label} />
      ))}

      {/* Back bench panel for the rack area */}
      <rect x={126} y={340} width={244} height={98} rx={10} fill={P.benchTop} stroke={P.ink} strokeWidth={3} />

      {/* Delivery tube from the working tube into the lime-water tube */}
      {showDelivery ? (
        <g>
          <path
            d={'M ' + workX + ' ' + (tubeTop - 4) + ' C ' + workX + ' 250, ' + limeX + ' 250, ' + limeX + ' ' + (tubeTop - 4)}
            fill="none"
            stroke={P.ink}
            strokeWidth={8}
            strokeLinecap="round"
          />
          <path
            d={'M ' + workX + ' ' + (tubeTop - 4) + ' C ' + workX + ' 250, ' + limeX + ' 250, ' + limeX + ' ' + (tubeTop - 4)}
            fill="none"
            stroke={P.glassEdge}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {/* Spare tube */}
      <g>
        <rect x={320 - 14} y={tubeTop} width={28} height={tubeBottom - tubeTop} rx={12} fill={P.glass} stroke={P.ink} strokeWidth={3.5} />
        <rect x={320 - 8} y={tubeTop + 4} width={5} height={tubeBottom - tubeTop - 14} rx={2.5} fill={P.glassShine} />
      </g>

      {/* Lime-water tube */}
      <g>
        <rect x={limeX - 14} y={tubeTop} width={28} height={tubeBottom - tubeTop} rx={12} fill={P.glass} stroke={P.ink} strokeWidth={3.5} />
        <rect
          x={limeX - 10}
          y={liquidTop}
          width={20}
          height={tubeBottom - liquidTop - 10}
          rx={8}
          fill={limeMilky ? P.limeWaterMilky : P.limeWaterClear}
        />
        <rect x={limeX - 8} y={tubeTop + 4} width={5} height={tubeBottom - tubeTop - 16} rx={2.5} fill={P.glassShine} opacity={0.7} />
      </g>

      {/* Working tube */}
      <g>
        <rect x={workX - 14} y={tubeTop} width={28} height={tubeBottom - tubeTop} rx={12} fill={P.glass} stroke={P.ink} strokeWidth={3.5} />
        {solutionPrepared ? (
          <rect
            x={workX - 10}
            y={liquidTop}
            width={20}
            height={tubeBottom - liquidTop - 10}
            rx={8}
            fill={workingFill}
          />
        ) : null}
        {flags?.pptRing ? (
          <ellipse cx={workX} cy={liquidTop + 8} rx={9} ry={3.5} fill="none" stroke={P.brownRing} strokeWidth={3} />
        ) : null}
        {flags?.brownRing ? (
          <ellipse cx={workX} cy={liquidTop + 16} rx={9} ry={3} fill="none" stroke={P.brownRing} strokeWidth={3} />
        ) : null}
        {flags?.ppt ? <PrecipitateDots cx={workX} bottomY={tubeBottom - 6} fill={flags.pptFill} /> : null}
        {flags?.whitePpt && !flags?.ppt ? (
          <PrecipitateDots cx={workX} bottomY={tubeBottom - 6} fill={P.whitePpt} />
        ) : null}
        {flags?.purpleRing ? (
          <ellipse cx={workX} cy={liquidTop + 8} rx={9} ry={3.5} fill="none" stroke={P.deepSlate} strokeWidth={3} />
        ) : null}
        {flags?.cloudy || flags?.benzidineBlue ? (
          <g opacity={0.9}>
            <ellipse cx={workX} cy={liquidTop + 14} rx={8} ry={5} fill={cloudFill} stroke={P.glassEdge} strokeWidth={1.2} />
            <ellipse cx={workX - 3} cy={liquidTop + 24} rx={6} ry={4} fill={cloudFill} opacity={0.85} />
          </g>
        ) : null}
        {flags?.sulphurSink ? (
          <g>
            {[
              { dx: -4, dy: -12, r: 2.6 },
              { dx: 3, dy: -18, r: 2.4 },
              { dx: 0, dy: -26, r: 2.8 },
            ].map((dot, index) => (
              <circle
                key={index}
                cx={workX + dot.dx}
                cy={tubeBottom + dot.dy}
                r={dot.r}
                fill={P.chemistryAmber}
                stroke={P.ink}
                strokeWidth={1}
              />
            ))}
          </g>
        ) : null}
        {flags?.silverMirror ? (
          <rect
            x={workX + 4}
            y={liquidTop + 2}
            width={5}
            height={tubeBottom - liquidTop - 18}
            rx={2.5}
            fill={PA.silverMirror}
            stroke={P.glassEdge}
            strokeWidth={1}
          />
        ) : null}
        {flags?.litmusRed ? (
          <rect
            x={workX + 22}
            y={tubeTop + 16}
            width={10}
            height={30}
            rx={2}
            fill={PA.warmRose}
            stroke={P.ink}
            strokeWidth={2}
          />
        ) : null}
        <rect x={workX - 8} y={tubeTop + 4} width={5} height={tubeBottom - tubeTop - 16} rx={2.5} fill={P.glassShine} opacity={0.7} />
      </g>

      {/* Gas bubble swarm above the working tube */}
      {flags?.effervescence ? (
        <g>
          {[
            { dx: -8, y: tubeTop - 18, r: 4 },
            { dx: 2, y: tubeTop - 34, r: 5 },
            { dx: -3, y: tubeTop - 52, r: 3.5 },
            { dx: 7, y: tubeTop - 66, r: 4.5 },
            { dx: -5, y: tubeTop - 80, r: 3 },
            { dx: 4, y: tubeTop - 96, r: 4 },
            { dx: -2, y: tubeTop - 112, r: 3 },
          ]
            .slice(0, flags.brisk ? 7 : 4)
            .map((bubble, index) => (
              <circle
                key={index}
                cx={workX + bubble.dx}
                cy={bubble.y}
                r={bubble.r}
                fill={P.bubbleFill}
                stroke={P.bubbleStroke}
                strokeWidth={1.5}
              />
            ))}
        </g>
      ) : null}

      {/* Fume plumes from the working tube mouth */}
      {flags?.fumes ? (
        <WavyPlume cx={workX} topY={tubeTop - 8} color={flags.fumeFill} count={3} />
      ) : null}

      {/* Smell squiggles */}
      {flags?.smell ? (
        <g stroke={P.smellSquiggle} strokeWidth={2.5} fill="none" strokeLinecap="round">
          <path d={'M ' + (workX - 26) + ' ' + (tubeTop + 30) + ' q 6 -8 12 0 q 6 8 12 0'} />
          <path d={'M ' + (workX + 18) + ' ' + (tubeTop + 18) + ' q 6 -8 12 0 q 6 8 12 0'} />
          <path d={'M ' + (workX + 22) + ' ' + (tubeTop + 52) + ' q 5 -7 10 0 q 5 7 10 0'} />
        </g>
      ) : null}

      {/* Wooden test tube rack */}
      <g>
        <rect x={140} y={302} width={216} height={22} rx={7} fill={P.woodMid} stroke={P.ink} strokeWidth={4} />
        <rect x={144} y={306} width={208} height={6} rx={3} fill={P.woodLight} />
        <rect x={140} y={394} width={216} height={40} rx={8} fill={P.woodMid} stroke={P.ink} strokeWidth={4} />
        <rect x={146} y={400} width={204} height={8} rx={4} fill={P.woodLight} />
        <rect x={140} y={310} width={18} height={124} rx={6} fill={P.woodDark} stroke={P.ink} strokeWidth={3.5} />
        <rect x={338} y={310} width={18} height={124} rx={6} fill={P.woodDark} stroke={P.ink} strokeWidth={3.5} />
        {/* Rack holes hint (grain marks) */}
        <line x1={162} y1={420} x2={334} y2={420} stroke={P.woodGrain} strokeWidth={2.5} strokeLinecap="round" />
      </g>

      {/* Burner with warm flame */}
      <g>
        <rect x={420} y={412} width={56} height={24} rx={8} fill={P.woodDark} stroke={P.ink} strokeWidth={3.5} />
        <rect x={437} y={356} width={22} height={58} rx={5} fill={P.benchRim} stroke={P.ink} strokeWidth={3.5} />
        <rect x={432} y={350} width={32} height={10} rx={4} fill={P.chemistryAmberDeep} stroke={P.ink} strokeWidth={3} />
        <g transform={heatingActive ? 'translate(448 352) scale(1.25) translate(-448 -352)' : undefined}>
          <path
            d="M 448 300 C 462 326, 462 340, 448 350 C 434 340, 434 326, 448 300 Z"
            fill={P.flameOuter}
            stroke={P.ink}
            strokeWidth={3}
          />
          <path d="M 448 318 C 455 332, 455 341, 448 348 C 441 341, 441 332, 448 318 Z" fill={P.flameMid} />
          <path d="M 448 332 C 451 338, 451 342, 448 346 C 445 342, 445 338, 448 332 Z" fill={P.flameCore} />
        </g>
      </g>

      {/* Watch glass on the bench */}
      <g>
        <path
          d="M 356 452 Q 384 466 412 452"
          fill={P.glass}
          stroke={P.ink}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </g>

      {/* Given salt bottle — label 'Given salt' ONLY, never the species */}
      <g id="ttr-given-salt" data-ttr-given-salt="true">
        <rect x={498} y={360} width={64} height={76} rx={10} fill={P.glass} stroke={P.ink} strokeWidth={4} />
        <rect x={514} y={338} width={32} height={24} fill={P.glass} stroke={P.ink} strokeWidth={3.5} />
        <rect x={509} y={328} width={42} height={12} rx={4} fill={P.chemistryAmber} stroke={P.ink} strokeWidth={3} />
        <rect
          x={506}
          y={402}
          width={48}
          height={26}
          rx={6}
          fill={saltSolidHex}
          stroke={P.glassEdge}
          strokeWidth={1.5}
        />
        <rect
          x={490}
          y={372}
          width={80}
          height={22}
          rx={5}
          fill={P.card}
          stroke={P.ink}
          strokeWidth={2}
        />
        <text
          x={530}
          y={387}
          textAnchor="middle"
          fontSize={givenFitted.fontSize}
          fontWeight={700}
          fill={P.ink}
          style={{ fontFamily: T.displayFont }}
        >
          {givenFitted.text}
        </text>
      </g>

      {/* Guided-only callout tags (auto-hidden in Exam Test) */}
      <CalloutTag x={112} y={126} label="Reagent bottles" targetX={62} targetY={72} examMode={examMode} />
      {activeStationId !== null && activeStationId.startsWith('ttr-stn-') ? (
        <CalloutTag
          x={470}
          y={127}
          label="Deliver the gas into the lime water"
          targetX={278}
          targetY={290}
          tone="accent"
          examMode={examMode}
        />
      ) : null}
    </svg>
  );
}
