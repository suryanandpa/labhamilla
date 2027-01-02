/**
 * bot-07 Paper Chromatography of Plant Pigments — Interactive Bench (MIT License).
 *
 * Thick #1A1412 ink outlines, hard comic offset shadows, warm + botany palette (zero blue),
 * wash-out honest consequence when solvent >= baseline, movable cm ruler, Rf table,
 * controlled Watch How sync, and strict Exam Test DOM guard.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { playSfx } from '@/utils/sfx';
import { BOTANY_PALETTE as P, coachText, parseFiniteNumber, type BotanyReadinessCheck } from './shared';
import {
  CHROMATOGRAPHY_COACH_STEPS,
  CHROMATOGRAPHY_DEMO_FRAMES,
  bandPositionsAtProgress,
  doesSpotWashOut,
  generateChromatographyRun,
  gradeChromatographyAttempt,
  pickChromatographyViva,
  type ChromatographyRunSpec,
  type PigmentId,
} from './chromatographyLab';

interface JarSvgProps {
  run: ChromatographyRunSpec;
  baselineDrawn: boolean;
  spotTaps: number;
  solventDepthCm: number;
  hung: boolean;
  washedOut: boolean;
  progressPct: number;
  frontMarked: boolean;
  showRuler: boolean;
  rulerOffsetPx: number;
  revealNames: boolean;
}

const CM_TO_PX = 21;
const STRIP_BOTTOM_Y = 342;
const STRIP_TOP_Y = 56;

function ChromatographyJarSvg(props: JarSvgProps) {
  const {
    run,
    baselineDrawn,
    spotTaps,
    solventDepthCm,
    hung,
    washedOut,
    progressPct,
    frontMarked,
    showRuler,
    rulerOffsetPx,
    revealNames,
  } = props;

  const baselineY = STRIP_BOTTOM_Y - run.baselineCm * CM_TO_PX;
  const solventSurfaceY = STRIP_BOTTOM_Y - solventDepthCm * CM_TO_PX;
  const { solventMovedCm, positions } = bandPositionsAtProgress(run, washedOut ? 0 : progressPct);
  const frontY = baselineY - solventMovedCm * CM_TO_PX;

  const cmTicks = Array.from({ length: 12 }, (_, i) => i);

  return (
    <svg
      id="chr-jar-svg"
      viewBox="0 0 420 400"
      role="img"
      aria-label="Ascending paper chromatography jar with filter paper strip and centimetre ruler"
      className="mx-auto block w-full max-w-[440px] rounded-2xl border-[3px] border-ink bg-card shadow-[0_4px_0_var(--shadow-ink)]"
    >
      {/* Bench mat */}
      <rect x={14} y={14} width={392} height={372} rx={14} fill={P.matSage} stroke={P.ink} strokeWidth={2.5} />
      <rect x={30} y={346} width={360} height={24} rx={8} fill={P.wood} stroke={P.ink} strokeWidth={2.5} />

      {/* Chromatography jar body */}
      <rect x={92} y={48} width={176} height={300} rx={16} fill={P.glassFill} stroke={P.ink} strokeWidth={3.5} />

      {/* Cork + hook */}
      {(hung || frontMarked) && (
        <g>
          <path d="M 100 32 L 260 32 L 250 56 L 110 56 Z" fill={P.cork} stroke={P.ink} strokeWidth={3} />
          <line x1={180} y1={56} x2={180} y2={66} stroke={P.ink} strokeWidth={3} />
        </g>
      )}

      {/* Solvent pool */}
      {solventDepthCm > 0 && (
        <g>
          <rect
            x={96}
            y={solventSurfaceY}
            width={168}
            height={Math.max(4, 344 - solventSurfaceY)}
            rx={6}
            fill={washedOut ? P.leafLight : P.solvent}
            opacity={washedOut ? 0.6 : 0.92}
          />
          <line
            x1={96}
            y1={solventSurfaceY}
            x2={264}
            y2={solventSurfaceY}
            stroke={P.ink}
            strokeWidth={2}
          />
        </g>
      )}

      {/* Filter paper strip (Whatman No. 1) */}
      <g transform={hung ? 'translate(0, 0)' : 'translate(0, -10)'}>
        <rect
          x={142}
          y={STRIP_TOP_Y}
          width={76}
          height={STRIP_BOTTOM_Y - STRIP_TOP_Y}
          rx={3}
          fill={P.card}
          stroke={P.ink}
          strokeWidth={2.5}
        />

        {/* Pencil baseline at 2.0 cm */}
        {baselineDrawn && (
          <line
            x1={144}
            y1={baselineY}
            x2={216}
            y2={baselineY}
            stroke={P.ink}
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
        )}

        {/* Capillary extract spot */}
        {spotTaps > 0 && !washedOut && progressPct < 20 && (
          <ellipse
            cx={180}
            cy={baselineY}
            rx={6 + Math.min(spotTaps, 4) * 1.4}
            ry={4 + Math.min(spotTaps, 4) * 0.9}
            fill={P.leafDark}
            opacity={Math.min(1, 0.35 + spotTaps * 0.2)}
            stroke={P.ink}
            strokeWidth={1.2}
          />
        )}

        {/* Wet ascending solvent shading */}
        {hung && !washedOut && progressPct > 0 && (
          <rect
            x={144}
            y={Math.max(STRIP_TOP_Y + 2, frontY)}
            width={72}
            height={Math.max(0, STRIP_BOTTOM_Y - Math.max(STRIP_TOP_Y + 2, frontY))}
            fill={P.solvent}
            opacity={0.45}
          />
        )}

        {/* Solvent front pencil line */}
        {hung && !washedOut && progressPct > 0 && (
          <g>
            <line
              x1={142}
              y1={frontY}
              x2={218}
              y2={frontY}
              stroke={frontMarked ? P.ink : P.solventLine}
              strokeWidth={frontMarked ? 2.4 : 2}
              strokeDasharray={frontMarked ? undefined : '4 2'}
            />
            {frontMarked && (
              <text x={224} y={frontY + 4} fill={P.ink} fontSize={10.5} fontWeight={700}>
                SF
              </text>
            )}
          </g>
        )}

        {/* Separated pigment bands */}
        {hung &&
          !washedOut &&
          progressPct >= 15 &&
          run.bands.map((band) => {
            const moved = positions[band.id];
            const bandY = baselineY - moved * CM_TO_PX;
            if (bandY < STRIP_TOP_Y + 4) return null;
            return (
              <g key={band.id}>
                <rect
                  x={148}
                  y={bandY - 6}
                  width={64}
                  height={12}
                  rx={5}
                  fill={band.fillHex}
                  stroke={P.ink}
                  strokeWidth={1.5}
                />
                {revealNames && (
                  <g>
                    <rect x={28} y={bandY - 9} width={104} height={18} rx={6} fill={P.cream} stroke={P.ink} strokeWidth={1.4} />
                    <text
                      x={80}
                      y={bandY + 4}
                      textAnchor="middle"
                      fill={P.ink}
                      fontSize={9.5}
                      fontWeight={700}
                    >
                      {band.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

        {/* Baseline badge */}
        {baselineDrawn && (
          <text x={180} y={baselineY + 14} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={700}>
            0 cm (baseline)
          </text>
        )}
      </g>

      {/* Movable physical cm ruler (0 cm aligned to baseline) */}
      {showRuler && (
        <g transform={`translate(0, ${rulerOffsetPx})`}>
          <rect x={292} y={STRIP_TOP_Y - 10} width={48} height={298} rx={6} fill={P.ruler} stroke={P.ink} strokeWidth={2.5} />
          <text x={316} y={STRIP_TOP_Y + 7} textAnchor="middle" fill={P.ink} fontSize={10} fontWeight={800}>
            cm
          </text>
          {cmTicks.map((cm) => {
            const y = baselineY - cm * CM_TO_PX;
            if (y < STRIP_TOP_Y + 14 || y > STRIP_BOTTOM_Y - 2) return null;
            return (
              <g key={cm}>
                <line x1={292} y1={y} x2={310} y2={y} stroke={P.ink} strokeWidth={1.8} />
                {cm + 0.5 <= 11 && y - CM_TO_PX / 2 >= STRIP_TOP_Y + 14 && (
                  <line x1={292} y1={y - CM_TO_PX / 2} x2={302} y2={y - CM_TO_PX / 2} stroke={P.ink} strokeWidth={1.2} />
                )}
                <text
                  x={314}
                  y={y + 4}
                  fill={P.ink}
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="'JetBrains Mono', monospace"
                >
                  {cm}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* Wash-out warning banner inside SVG */}
      {washedOut && (
        <g>
          <rect x={70} y={168} width={220} height={46} rx={12} fill={P.alertSoft} stroke={P.alert} strokeWidth={2.5} />
          <text x={180} y={188} textAnchor="middle" fill={P.ink} fontSize={12} fontWeight={800}>
            Spot washed into solvent!
          </text>
          <text x={180} y={204} textAnchor="middle" fill={P.ink} fontSize={10.5} fontWeight={700}>
            Lower solvent below 2.0 cm & restart.
          </text>
        </g>
      )}
    </svg>
  );
}

interface BandInputState {
  pigmentCm: string;
  solventCm: string;
  rf: string;
}

const EMPTY_INPUTS: Record<PigmentId, BandInputState> = {
  carotene: { pigmentCm: '', solventCm: '', rf: '' },
  xanthophyll: { pigmentCm: '', solventCm: '', rf: '' },
  'chlorophyll-a': { pigmentCm: '', solventCm: '', rf: '' },
  'chlorophyll-b': { pigmentCm: '', solventCm: '', rf: '' },
};

export default function ChromatographyBench(props: ApparatusContract) {
  const {
    mode,
    seed,
    onRecordReading,
    onSubmitAttempt,
    onCoachEvent,
    onActionEvent,
    onAutoDemoStateChange,
    demoStepIndex = 0,
  } = props;

  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const run = useMemo(() => generateChromatographyRun(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickChromatographyViva(seed, mode), [seed, mode]);

  const [baselineDrawn, setBaselineDrawn] = useState(false);
  const [spotTaps, setSpotTaps] = useState(0);
  const [solventDepthCm, setSolventDepthCm] = useState(1.0);
  const [hung, setHung] = useState(false);
  const [washedOut, setWashedOut] = useState(false);
  const [washedOutEver, setWashedOutEver] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [frontMarked, setFrontMarked] = useState(false);
  const [showRuler, setShowRuler] = useState(true);
  const [inputs, setInputs] = useState<Record<PigmentId, BandInputState>>(EMPTY_INPUTS);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [vivaSelected, setVivaSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [readiness, setReadiness] = useState<readonly BotanyReadinessCheck[]>([]);
  const serialRef = useRef(1);

  const coach = useCoachEngine({ steps: CHROMATOGRAPHY_COACH_STEPS, mode, playSound: !isExam });

  const clampedDemo = Math.min(Math.max(0, demoStepIndex), CHROMATOGRAPHY_DEMO_FRAMES.length - 1);
  const demoFrame = CHROMATOGRAPHY_DEMO_FRAMES[clampedDemo] ?? CHROMATOGRAPHY_DEMO_FRAMES[0];

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemo,
      totalSteps: CHROMATOGRAPHY_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemo >= CHROMATOGRAPHY_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemo, demoFrame, onAutoDemoStateChange]);

  const activeBaseline = isDemo ? demoFrame.baselineDrawn : baselineDrawn;
  const activeTaps = isDemo ? demoFrame.spotTaps : spotTaps;
  const activeSolvent = isDemo ? demoFrame.solventDepthCm : solventDepthCm;
  const activeHung = isDemo ? demoFrame.hung : hung;
  const activeProgress = isDemo ? demoFrame.progressPct : progressPct;
  const activeMarked = isDemo ? demoFrame.frontMarked : frontMarked;
  const currentCoachStep =
    CHROMATOGRAPHY_COACH_STEPS[coach.state.stepIndex] ?? CHROMATOGRAPHY_COACH_STEPS[0];

  const handleHangStrip = () => {
    if (isDemo || submitted) return;
    if (!baselineDrawn || spotTaps === 0) {
      setFeedback('Draw the pencil baseline and apply the leaf spot before hanging the strip.');
      playSfx('alla-thud');
      return;
    }
    if (doesSpotWashOut(solventDepthCm, run.baselineCm)) {
      setHung(true);
      setWashedOut(true);
      setWashedOutEver(true);
      setProgressPct(0);
      setFrontMarked(false);
      setFeedback('Solvent reached the 2.0 cm baseline — the pigment spot washed into the jar! Lower solvent below 2.0 cm and press Reset strip.');
      playSfx('alla-thud');
      return;
    }
    setHung(true);
    setWashedOut(false);
    setFeedback('Strip hung and jar corked. Drag Run progress to 100% to separate the pigments.');
    playSfx('tactile-clack');
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
  };

  const handleResetStrip = () => {
    if (isDemo || submitted) return;
    setBaselineDrawn(false);
    setSpotTaps(0);
    setSolventDepthCm(1.0);
    setHung(false);
    setWashedOut(false);
    setProgressPct(0);
    setFrontMarked(false);
    setFeedback('Fresh Whatman strip mounted. Start with the pencil baseline.');
    playSfx('pop-bubble');
  };

  const handleSaveRow = (bandId: PigmentId, slotLabel: string, bandName: string, colourLabel: string) => {
    if (isDemo || submitted) return;
    const row = inputs[bandId];
    const pig = parseFiniteNumber(row.pigmentCm);
    const sol = parseFiniteNumber(row.solventCm);
    const rf = parseFiniteNumber(row.rf);
    if (pig === null || sol === null || rf === null) {
      setFeedback(`Enter pigment distance, solvent distance, and Rf for ${isExam ? slotLabel : bandName}.`);
      playSfx('alla-thud');
      return;
    }
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(props.labId, serialRef.current++, timestamp),
      labId: props.labId,
      timestamp,
      values: {
        pigment: isExam && !submitted ? slotLabel : bandName,
        colour: colourLabel,
        pigment_distance: pig,
        solvent_distance: sol,
        rf,
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');
    setFeedback(`Saved row for ${isExam && !submitted ? slotLabel : bandName}.`);
    playSfx('ding-sparkle');
  };

  const handleSubmit = () => {
    if (isDemo || submitted) return;
    const entries = run.bands.map((band) => ({
      pigmentId: band.id,
      pigmentCm: parseFiniteNumber(inputs[band.id].pigmentCm),
      solventCm: parseFiniteNumber(inputs[band.id].solventCm),
      rf: parseFiniteNumber(inputs[band.id].rf),
    }));
    const result = gradeChromatographyAttempt({
      run,
      baselineDrawn,
      spotTaps,
      solventDepthCm,
      washedOutEver,
      progressPct,
      frontMarked,
      entries,
      vivaSelectedIndex: vivaSelected,
      vivaPrompt,
    });
    setReadiness(result.readiness);
    setSubmitted(true);
    playSfx(result.breakdown.earnedTotal >= 3 ? 'ding-sparkle' : 'alla-thud');
    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: false,
      notes: result.notes,
      meta: result.meta,
    });
  };

  const updateInput = (bandId: PigmentId, key: keyof BandInputState, value: string) => {
    setInputs((prev) => ({
      ...prev,
      [bandId]: {
        ...prev[bandId],
        [key]: value,
      },
    }));
  };

  return (
    <div className="flex flex-col gap-4" data-botany-bench="chromatography">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
            Ascending Paper Chromatography
          </p>
          <p className="font-display text-lg font-bold text-ink">
            {isExam && !submitted
              ? 'Separate the leaf extract and measure each band from the baseline'
              : 'Leaf extract in petroleum ether : acetone (9 : 1)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">
            Step {isDemo ? clampedDemo + 1 : coach.state.stepIndex + 1} /{' '}
            {isDemo ? CHROMATOGRAPHY_DEMO_FRAMES.length : CHROMATOGRAPHY_COACH_STEPS.length}
          </Badge>
          {!isDemo && (
            <Button variant="secondary" size="sm" onClick={handleResetStrip}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset strip
            </Button>
          )}
        </div>
      </div>

      {!isExam && !isDemo && (
        <div className="flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-card px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm font-bold text-ink">
              <PunchText text={coachText(currentCoachStep.text)} />
            </p>
            <div className="flex shrink-0 gap-1">
              <Button variant="secondary" size="sm" onClick={coach.back} disabled={coach.state.stepIndex === 0} aria-label="Previous guide step">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={coach.next}
                disabled={coach.state.stepIndex >= CHROMATOGRAPHY_COACH_STEPS.length - 1}
                aria-label="Next guide step"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          {currentCoachStep.clue && (
            <p className="flex items-start gap-1.5 text-xs font-semibold text-ink-2">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--subject-text)]" aria-hidden="true" />
              <span>{coachText(currentCoachStep.clue)}</span>
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Jar SVG + setup buttons */}
        <div className="flex flex-col gap-3">
          <ChromatographyJarSvg
            run={run}
            baselineDrawn={activeBaseline}
            spotTaps={activeTaps}
            solventDepthCm={activeSolvent}
            hung={activeHung}
            washedOut={!isDemo && washedOut}
            progressPct={activeProgress}
            frontMarked={activeMarked}
            showRuler={showRuler}
            rulerOffsetPx={0}
            revealNames={!isExam || submitted}
          />

          <div
            id="chr-controls"
            className="flex flex-col gap-3 rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeBaseline}
                onClick={() => {
                  setBaselineDrawn(true);
                  playSfx('tactile-clack');
                }}
              >
                {activeBaseline ? '✓ Baseline drawn (2.0 cm)' : 'Draw pencil baseline'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || !activeBaseline || activeHung}
                onClick={() => {
                  setSpotTaps((n) => Math.min(5, n + 1));
                  playSfx('pop-bubble');
                }}
              >
                Apply leaf spot ({activeTaps}×)
              </Button>
            </div>

            <label id="chr-solvent-slider" className="flex flex-col gap-1 text-xs font-bold text-ink">
              <span>Solvent depth in jar: {activeSolvent.toFixed(1)} cm</span>
              <input
                type="range"
                min={0.5}
                max={2.6}
                step={0.1}
                value={activeSolvent}
                disabled={isDemo || submitted || activeHung}
                onChange={(e) => setSolventDepthCm(Number(e.target.value))}
                className="w-full accent-[#42933A]"
              />
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                size="sm"
                disabled={isDemo || submitted || activeHung}
                onClick={handleHangStrip}
              >
                {activeHung ? 'Strip hung in jar' : 'Hang strip & cork jar'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowRuler((v) => !v)}
              >
                {showRuler ? 'Hide ruler' : 'Show cm ruler'}
              </Button>
            </div>

            <label id="chr-run-slider" className="flex flex-col gap-1 text-xs font-bold text-ink">
              <span>Run progress: {Math.round(activeProgress)}%</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={activeProgress}
                disabled={isDemo || submitted || !activeHung || washedOut}
                onChange={(e) => setProgressPct(Number(e.target.value))}
                className="w-full accent-[#42933A]"
              />
            </label>

            <Button
              id="chr-mark-btn"
              variant="secondary"
              size="sm"
              disabled={isDemo || submitted || !activeHung || washedOut || activeProgress < 95 || activeMarked}
              onClick={() => {
                setFrontMarked(true);
                playSfx('ding-sparkle');
              }}
            >
              {activeMarked ? '✓ Solvent front marked (SF)' : 'Mark solvent front'}
            </Button>

            {feedback && <p className="text-xs font-bold text-ink-2">{feedback}</p>}
          </div>
        </div>

        {/* Right: Rf Calculator Table + Quick Viva */}
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]">
            <p className="mb-1 text-xs font-extrabold uppercase tracking-wider text-ink-3">
              Pigment Measurements &amp; Rf
            </p>
            <p className="mb-3 text-xs font-semibold text-ink-2">
              Measure from the 0 cm baseline using the ruler beside the strip.{' '}
              <span className="font-mono font-bold">Rf = d_pigment / d_solvent</span>
            </p>

            <div className="flex flex-col gap-2.5">
              {run.bands.map((band) => {
                const label = isExam && !submitted ? band.slotLabel : band.name;
                return (
                  <div
                    key={band.id}
                    className="rounded-xl border-[2px] border-ink bg-elevated p-2.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold text-ink">
                        <span
                          className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-ink"
                          style={{ backgroundColor: band.fillHex }}
                          aria-hidden="true"
                        />
                        {label}
                      </span>
                      <span className="text-xs font-semibold text-ink-2">{band.colourLabel}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="flex flex-col gap-0.5 text-[11px] font-bold text-ink-2">
                        <span>Pigment cm</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={inputs[band.id].pigmentCm}
                          disabled={isDemo || submitted}
                          onChange={(e) => updateInput(band.id, 'pigmentCm', e.target.value)}
                          placeholder="cm"
                          className="min-h-10 rounded-lg border-[2px] border-ink bg-card px-2 font-mono text-xs font-bold text-ink"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[11px] font-bold text-ink-2">
                        <span>Solvent cm</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={inputs[band.id].solventCm}
                          disabled={isDemo || submitted}
                          onChange={(e) => updateInput(band.id, 'solventCm', e.target.value)}
                          placeholder="cm"
                          className="min-h-10 rounded-lg border-[2px] border-ink bg-card px-2 font-mono text-xs font-bold text-ink"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[11px] font-bold text-ink-2">
                        <span>Rf</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={inputs[band.id].rf}
                          disabled={isDemo || submitted}
                          onChange={(e) => updateInput(band.id, 'rf', e.target.value)}
                          placeholder="0.xx"
                          className="min-h-10 rounded-lg border-[2px] border-ink bg-card px-2 font-mono text-xs font-bold text-ink"
                        />
                      </label>
                    </div>
                    {!isDemo && !submitted && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-2"
                        onClick={() => handleSaveRow(band.id, band.slotLabel, band.name, band.colourLabel)}
                      >
                        Save row
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]">
            <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-3">Quick Viva</p>
            <p className="mb-2 text-sm font-bold text-ink">{vivaPrompt.question}</p>
            <div className="flex flex-col gap-1.5">
              {vivaPrompt.options.map((option, idx) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border-[2px] border-ink bg-elevated px-3 py-2 text-xs font-bold text-ink"
                >
                  <input
                    type="radio"
                    name={`chr-viva-${props.labId}`}
                    checked={vivaSelected === idx}
                    disabled={isDemo || submitted}
                    onChange={() => setVivaSelected(idx)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#42933A]"
                  />
                  <span className="min-w-0 flex-1 break-words">{option}</span>
                </label>
              ))}
            </div>
            {submitted && (
              <p className="mt-2 rounded-xl border-[2px] border-ink bg-[var(--subject-soft)] px-3 py-2 text-xs font-bold text-ink">
                {vivaPrompt.explanation}
              </p>
            )}
          </div>

          {!isDemo && !submitted && (
            <Button id="chr-submit-btn" size="lg" onClick={handleSubmit}>
              Submit Attempt
            </Button>
          )}
        </div>
      </div>

      {submitted && (
        <div className="rounded-2xl border-[3px] border-ink bg-elevated p-4 shadow-[0_4px_0_var(--shadow-ink)]">
          <p className="font-display text-lg font-bold text-ink">
            Run Reveal — Solvent front: <span className="font-mono">{run.solventFrontCm.toFixed(1)} cm</span>
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {run.bands.map((band) => (
              <li key={band.id} className="text-xs font-bold text-ink">
                {band.name} ({band.colourLabel}): <span className="font-mono">{band.distanceCm.toFixed(1)} cm</span> · Rf{' '}
                <span className="font-mono">{band.rf.toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-3 flex flex-col gap-1">
            {readiness.map((item) => (
              <li key={item.id} className="text-xs font-bold text-ink">
                {item.passed ? '✓' : '✗'} {item.label}: <span className="font-semibold text-ink-2">{item.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
