/**
 * bot-09 Yeast Fermentation — Interactive Bench (MIT License).
 *
 * Thick #1A1412 ink outlines, hard comic offset shadows, warm + botany palette (zero blue),
 * honest missing-reactant & denaturation consequences, lime-water milky -> clear transition,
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
import { BOTANY_PALETTE as P, coachText, type BotanyReadinessCheck } from './shared';
import {
  BATH_TEMPS,
  YEAST_COACH_STEPS,
  YEAST_DEMO_FRAMES,
  fermentationAt,
  generateYeastSpec,
  gradeYeastAttempt,
  pickYeastViva,
  type BathTempKey,
  type LimeWaterState,
} from './yeastLab';

interface BenchSvgProps {
  hasGlucose: boolean;
  hasYeast: boolean;
  hasTube: boolean;
  bath: BathTempKey;
  bubblesPerMin: number;
  limeWater: LimeWaterState;
}

function limeFillFor(state: LimeWaterState): string {
  switch (state) {
    case 'milky':
      return '#EAE6DF';
    case 'faint-milky':
      return '#F2F0EB';
    case 'cleared-excess':
    case 'clear':
      return P.water;
  }
}

function YeastBenchSvg({
  hasGlucose,
  hasYeast,
  hasTube,
  bath,
  bubblesPerMin,
  limeWater,
}: BenchSvgProps) {
  const bathFill = bath === 'cold' ? P.waterDeep : bath === 'hot' ? P.accent : P.elevated;
  const flaskFill = hasGlucose && hasYeast ? '#F1D48A' : hasGlucose ? P.solvent : P.glassFill;
  const bubbles = Math.min(6, Math.round(bubblesPerMin / 6));

  return (
    <svg
      id="yst-bench-svg"
      viewBox="0 0 420 330"
      role="img"
      aria-label="Yeast fermentation conical flask in water bath connected by delivery tube to lime water"
      className="mx-auto block w-full max-w-[460px] rounded-2xl border-[3px] border-ink bg-card shadow-[0_4px_0_var(--shadow-ink)]"
    >
      <rect x={14} y={14} width={392} height={302} rx={14} fill={P.matSage} stroke={P.ink} strokeWidth={2.5} />
      <rect x={28} y={266} width={364} height={24} rx={8} fill={P.wood} stroke={P.ink} strokeWidth={2.5} />

      {/* Water bath */}
      <rect x={42} y={154} width={174} height={116} rx={12} fill={bathFill} stroke={P.ink} strokeWidth={3} />
      <rect x={76} y={272} width={106} height={22} rx={8} fill={P.cream} stroke={P.ink} strokeWidth={2} />
      <text x={129} y={287} textAnchor="middle" fill={P.ink} fontSize={10} fontWeight={800} fontFamily="'JetBrains Mono', monospace">
        {BATH_TEMPS[bath].short} bath
      </text>

      {/* Hot bath flame */}
      {bath === 'hot' && (
        <g>
          <ellipse cx={104} cy={262} rx={8} ry={11} fill={P.flameOuter} />
          <ellipse cx={129} cy={260} rx={9} ry={13} fill={P.flameOuter} />
          <ellipse cx={154} cy={262} rx={8} ry={11} fill={P.flameOuter} />
        </g>
      )}

      {/* Conical flask */}
      <path d="M 108 112 L 150 112 L 178 242 Q 178 256 164 256 L 94 256 Q 80 256 80 242 Z" fill={P.glassFill} stroke={P.ink} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 94 188 L 164 188 L 175 242 Q 175 253 163 253 L 95 253 Q 83 253 83 242 Z" fill={flaskFill} />
      {hasGlucose && hasYeast && bubbles > 0 && (
        <ellipse cx={129} cy={188} rx={34} ry={6} fill={P.cream} stroke={P.ink} strokeWidth={1.6} />
      )}

      {/* Rubber cork & bent delivery tube */}
      {hasTube && (
        <g>
          <path d="M 102 98 L 156 98 L 150 118 L 108 118 Z" fill={P.cork} stroke={P.ink} strokeWidth={2.8} />
          <path d="M 129 98 L 129 66 Q 129 52 143 52 L 298 52 Q 312 52 312 66 L 312 222" fill="none" stroke={P.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 129 98 L 129 66 Q 129 52 143 52 L 298 52 Q 312 52 312 66 L 312 222" fill="none" stroke={P.cream} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* Lime water test tube */}
      <rect x={282} y={118} width={60} height={148} rx={26} fill={P.glassFill} stroke={P.ink} strokeWidth={3.5} />
      <rect x={286} y={156} width={52} height={106} rx={22} fill={limeFillFor(limeWater)} />
      {limeWater === 'milky' && (
        <text x={312} y={210} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={800}>
          MILKY
        </text>
      )}
      {limeWater === 'faint-milky' && (
        <text x={312} y={210} textAnchor="middle" fill={P.ink} fontSize={9} fontWeight={700}>
          cloudy
        </text>
      )}

      {/* CO2 bubbles inside lime water */}
      {hasTube &&
        Array.from({ length: bubbles }, (_, i) => (
          <circle
            key={i}
            cx={304 + (i % 2 === 0 ? -4 : 10)}
            cy={232 - i * 13}
            r={3.2}
            fill={P.card}
            stroke={P.ink}
            strokeWidth={1.5}
          />
        ))}

      <rect x={260} y={272} width={104} height={22} rx={8} fill={P.cream} stroke={P.ink} strokeWidth={2} />
      <text x={312} y={287} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={700}>
        Lime water
      </text>
    </svg>
  );
}

export default function YeastBench(props: ApparatusContract) {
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

  const spec = useMemo(() => generateYeastSpec(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickYeastViva(seed, mode), [seed, mode]);

  const [hasGlucose, setHasGlucose] = useState(false);
  const [hasYeast, setHasYeast] = useState(false);
  const [hasTube, setHasTube] = useState(false);
  const [bath, setBath] = useState<BathTempKey>('optimal');
  const [elapsedMin, setElapsedMin] = useState(0);
  const [testedBaths, setTestedBaths] = useState<BathTempKey[]>([]);
  const [sawMilky, setSawMilky] = useState(false);
  const [sawCleared, setSawCleared] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [vivaSelected, setVivaSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [readiness, setReadiness] = useState<readonly BotanyReadinessCheck[]>([]);
  const serialRef = useRef(1);

  const coach = useCoachEngine({ steps: YEAST_COACH_STEPS, mode, playSound: !isExam });

  const clampedDemo = Math.min(Math.max(0, demoStepIndex), YEAST_DEMO_FRAMES.length - 1);
  const demoFrame = YEAST_DEMO_FRAMES[clampedDemo] ?? YEAST_DEMO_FRAMES[0];

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemo,
      totalSteps: YEAST_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemo >= YEAST_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemo, demoFrame, onAutoDemoStateChange]);

  const activeGlucose = isDemo ? demoFrame.hasGlucose : hasGlucose;
  const activeYeast = isDemo ? demoFrame.hasYeast : hasYeast;
  const activeTube = isDemo ? demoFrame.hasTube : hasTube;
  const activeBath = isDemo ? demoFrame.bath : bath;
  const activeTime = isDemo ? demoFrame.elapsedMin : elapsedMin;

  const snap = fermentationAt(spec, activeBath, activeTime, {
    hasGlucose: activeGlucose,
    hasYeast: activeYeast,
    hasTube: activeTube,
  });

  const recordObservation = (nextBath: BathTempKey, nextTime: number) => {
    const nextSnap = fermentationAt(spec, nextBath, nextTime, { hasGlucose, hasYeast, hasTube });
    if (hasGlucose && hasYeast && hasTube) {
      setTestedBaths((prev) => (prev.includes(nextBath) ? prev : [...prev, nextBath]));
      if (nextSnap.limeWater === 'milky') setSawMilky(true);
      if (nextSnap.limeWater === 'cleared-excess') setSawCleared(true);
    }
  };

  const handleSaveRow = () => {
    if (isDemo || submitted) return;
    recordObservation(bath, elapsedMin);
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(props.labId, serialRef.current++, timestamp),
      labId: props.labId,
      timestamp,
      values: {
        setup: BATH_TEMPS[bath].label,
        time_min: elapsedMin,
        observation: `${snap.bubblesPerMin} bubbles/min · lime water: ${snap.limeWater}`,
        inference: snap.observation,
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');
    setFeedback(`Saved row for ${BATH_TEMPS[bath].short} at ${elapsedMin} min.`);
    playSfx('ding-sparkle');
  };

  const handleReset = () => {
    if (isDemo) return;
    setHasGlucose(false);
    setHasYeast(false);
    setHasTube(false);
    setBath('optimal');
    setElapsedMin(0);
    setTestedBaths([]);
    setSawMilky(false);
    setSawCleared(false);
    setFeedback(null);
    setVivaSelected(null);
    setSubmitted(false);
    setReadiness([]);
    onActionEvent('reset');
  };

  const handleSubmit = () => {
    if (isDemo || submitted) return;
    const result = gradeYeastAttempt({
      spec,
      hasGlucose,
      hasYeast,
      hasTube,
      testedBaths,
      sawMilky,
      sawCleared,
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

  const currentCoachStep = YEAST_COACH_STEPS[coach.state.stepIndex] ?? YEAST_COACH_STEPS[0];

  return (
    <div className="flex flex-col gap-4" data-botany-bench="yeast">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
            Yeast Fermentation &amp; Lime-Water Bench
          </p>
          <p className="font-display text-lg font-bold text-ink">
            Compare CO₂ evolution at 5 °C, 33 °C and 52 °C
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">
            Step {isDemo ? clampedDemo + 1 : coach.state.stepIndex + 1} /{' '}
            {isDemo ? YEAST_DEMO_FRAMES.length : YEAST_COACH_STEPS.length}
          </Badge>
          {!isDemo && (
            <Button variant="secondary" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset bench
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
              <Button variant="secondary" size="sm" onClick={coach.next} disabled={coach.state.stepIndex >= YEAST_COACH_STEPS.length - 1} aria-label="Next guide step">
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
        <div className="flex flex-col gap-3">
          <YeastBenchSvg
            hasGlucose={activeGlucose}
            hasYeast={activeYeast}
            hasTube={activeTube}
            bath={activeBath}
            bubblesPerMin={snap.bubblesPerMin}
            limeWater={snap.limeWater}
          />

          <div className="rounded-2xl border-[3px] border-ink bg-elevated px-3 py-2 text-xs font-bold text-ink shadow-[0_3px_0_var(--shadow-ink)]">
            {snap.bubblesPerMin} bubbles/min · {snap.observation}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div
            id="yst-controls"
            className="flex flex-col gap-3 rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeGlucose}
                onClick={() => {
                  setHasGlucose(true);
                  playSfx('water-plop');
                }}
              >
                {activeGlucose ? '✓ Glucose' : 'Add glucose'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeYeast}
                onClick={() => {
                  setHasYeast(true);
                  playSfx('pop-bubble');
                }}
              >
                {activeYeast ? '✓ Yeast' : 'Add yeast'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeTube}
                onClick={() => {
                  setHasTube(true);
                  playSfx('tactile-clack');
                  onActionEvent('setup_complete');
                }}
              >
                {activeTube ? '✓ Tube fitted' : 'Fit tube'}
              </Button>
            </div>

            <div id="yst-bath-picker" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['cold', 'optimal', 'hot'] as BathTempKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={isDemo || submitted}
                  onClick={() => {
                    setBath(key);
                    recordObservation(key, elapsedMin);
                    playSfx('tactile-clack');
                  }}
                  className={`min-h-11 rounded-xl border-[2px] border-ink px-2.5 py-2 text-xs font-bold ${
                    activeBath === key
                      ? 'bg-[#FFD83B] text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]'
                      : 'bg-elevated text-ink'
                  }`}
                  aria-pressed={activeBath === key}
                >
                  {BATH_TEMPS[key].short} bath
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-xs font-bold text-ink">
              <span>Elapsed time: {activeTime} min</span>
              <input
                type="range"
                min={0}
                max={16}
                step={1}
                value={activeTime}
                disabled={isDemo || submitted}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setElapsedMin(next);
                  recordObservation(bath, next);
                }}
                className="w-full accent-[#42933A]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button id="yst-log-btn" variant="secondary" size="sm" disabled={isDemo || submitted} onClick={handleSaveRow}>
                Save observation row
              </Button>
              <Badge tone="neutral">{testedBaths.length}/3 baths</Badge>
            </div>
            {feedback && <p className="text-xs font-bold text-ink-2">{feedback}</p>}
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
                    name={`yst-viva-${props.labId}`}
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
            <Button id="yst-submit-btn" size="lg" onClick={handleSubmit}>
              Submit Attempt
            </Button>
          )}
        </div>
      </div>

      {submitted && (
        <div className="rounded-2xl border-[3px] border-ink bg-elevated p-4 shadow-[0_4px_0_var(--shadow-ink)]">
          <p className="font-display text-lg font-bold text-ink">
            Run Reveal — Optimal 33 °C turns milky at <span className="font-mono">{spec.milkyMinOptimal} min</span>, clears at{' '}
            <span className="font-mono">{spec.milkyMinOptimal + 7} min</span>
          </p>
          <ul className="mt-2 flex flex-col gap-1">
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
