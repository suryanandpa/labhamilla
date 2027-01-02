/**
 * bot-08 Hydrilla Photosynthesis — Interactive Bench (MIT License).
 *
 * Thick #1A1412 ink outlines, hard comic offset shadows, warm + botany palette (zero blue),
 * reuses shared pure-SVG GraphPanel, honest CO2-starvation and empty-gas splinter consequences,
 * controlled Watch How sync, and strict Exam Test DOM guard.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { playSfx } from '@/utils/sfx';
import { BOTANY_PALETTE as P, coachText, type BotanyReadinessCheck } from './shared';
import {
  HYDRILLA_COACH_STEPS,
  HYDRILLA_DEMO_FRAMES,
  HYDRILLA_DISTANCES_CM,
  bubblesPerMinuteAt,
  generateHydrillaSpec,
  gradeHydrillaAttempt,
  lightIntensityForDistance,
  pickHydrillaViva,
  type HydrillaTrialEntry,
} from './hydrillaLab';

interface BenchSvgProps {
  hasBicarbonate: boolean;
  hasFunnelSetup: boolean;
  distanceCm: number;
  gasCollected: number;
  splinterLit: boolean;
  bubbleRate: number;
}

function HydrillaBenchSvg({
  hasBicarbonate,
  hasFunnelSetup,
  distanceCm,
  gasCollected,
  splinterLit,
  bubbleRate,
}: BenchSvgProps) {
  // Lamp x maps 10 cm (close, x=268) -> 50 cm (far, x=366)
  const lampX = 248 + ((distanceCm - 10) / 40) * 116;
  const beamOpacity = Math.max(0.14, 0.55 - ((distanceCm - 10) / 40) * 0.42);
  const gasH = Math.min(48, Math.max(0, (gasCollected / 100) * 48));
  const bubbleCount = Math.min(7, Math.max(0, Math.round(bubbleRate / 7)));

  return (
    <svg
      id="hyd-bench-svg"
      viewBox="0 0 420 340"
      role="img"
      aria-label="Hydrilla twigs under inverted funnel in sodium bicarbonate beaker beside a movable lamp"
      className="mx-auto block w-full max-w-[460px] rounded-2xl border-[3px] border-ink bg-card shadow-[0_4px_0_var(--shadow-ink)]"
    >
      <rect x={14} y={14} width={392} height={312} rx={14} fill={P.matSage} stroke={P.ink} strokeWidth={2.5} />
      <rect x={28} y={272} width={364} height={24} rx={8} fill={P.wood} stroke={P.ink} strokeWidth={2.5} />

      {/* Metre scale bar */}
      <rect x={148} y={260} width={228} height={14} rx={3} fill={P.ruler} stroke={P.ink} strokeWidth={1.8} />
      {HYDRILLA_DISTANCES_CM.map((d) => {
        const tx = 248 + ((d - 10) / 40) * 116;
        return (
          <g key={d}>
            <line x1={tx} y1={260} x2={tx} y2={267} stroke={P.ink} strokeWidth={1.4} />
            <text x={tx} y={288} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={700} fontFamily="'JetBrains Mono', monospace">
              {d}
            </text>
          </g>
        );
      })}
      <text x={306} y={306} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={700}>
        lamp distance (cm)
      </text>

      {/* Warm light rays */}
      <polygon
        points={`${lampX - 10},138 190,126 190,256`}
        fill={P.mango}
        opacity={beamOpacity}
      />

      {/* Beaker */}
      <rect x={76} y={120} width={116} height={152} rx={10} fill={P.glassFill} stroke={P.ink} strokeWidth={3.5} />
      {/* Water / NaHCO3 solution */}
      <rect
        x={80}
        y={146}
        width={108}
        height={122}
        rx={6}
        fill={hasBicarbonate ? P.leafSoft : P.water}
      />
      <line x1={80} y1={146} x2={188} y2={146} stroke={P.ink} strokeWidth={2} />

      {/* Inverted funnel + Hydrilla + gas tube */}
      {hasFunnelSetup && (
        <g>
          {/* Hydrilla sprigs */}
          <path d="M 118 258 Q 112 232 128 214 M 136 258 Q 144 234 134 210 M 148 256 Q 158 238 148 220" fill="none" stroke={P.leafDark} strokeWidth={4} strokeLinecap="round" />
          <path d="M 114 242 L 106 238 M 126 232 L 118 226 M 142 238 L 152 232 M 138 224 L 148 218" stroke={P.leaf} strokeWidth={3} strokeLinecap="round" />

          {/* Inverted funnel */}
          <path d="M 94 260 L 174 260 L 143 184 L 125 184 Z" fill="none" stroke={P.ink} strokeWidth={2.8} strokeLinejoin="round" />
          <rect x={125} y={136} width={18} height={48} fill="none" stroke={P.ink} strokeWidth={2.5} />

          {/* Inverted gas collection test tube */}
          <rect x={118} y={64} width={32} height={92} rx={14} fill={P.glassFill} stroke={P.ink} strokeWidth={3} />
          <rect x={121} y={68 + gasH} width={26} height={Math.max(4, 84 - gasH)} rx={4} fill={hasBicarbonate ? P.leafSoft : P.water} />
          {gasH > 2 && (
            <text x={134} y={84} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={800}>
              gas
            </text>
          )}

          {/* Rising oxygen bubbles (deterministic static spacing) */}
          {Array.from({ length: bubbleCount }, (_, i) => {
            const by = 204 - i * 16;
            const bx = 132 + (i % 2 === 0 ? -4 : 5);
            return (
              <circle
                key={i}
                cx={bx}
                cy={by}
                r={3 + (i % 2)}
                fill={P.card}
                stroke={P.ink}
                strokeWidth={1.6}
              />
            );
          })}
        </g>
      )}

      {/* Glowing splinter test */}
      {splinterLit && (
        <g>
          <line x1={82} y1={52} x2={122} y2={62} stroke={P.woodDeep} strokeWidth={4} strokeLinecap="round" />
          <ellipse cx={126} cy={62} rx={10} ry={7} fill={P.flameOuter} stroke={P.ink} strokeWidth={1.8} />
          <ellipse cx={126} cy={62} rx={5.5} ry={4} fill={P.flameInner} />
          <rect x={30} y={28} width={96} height={22} rx={8} fill={P.mango} stroke={P.ink} strokeWidth={2} />
          <text x={78} y={43} textAnchor="middle" fill={P.ink} fontSize={10} fontWeight={800}>
            O₂ rekindles!
          </text>
        </g>
      )}

      {/* Movable desk lamp */}
      <g transform={`translate(${lampX}, 0)`}>
        <rect x={-16} y={252} width={32} height={10} rx={4} fill={P.ink} />
        <line x1={0} y1={252} x2={0} y2={148} stroke={P.ink} strokeWidth={5} />
        <path d="M -22 150 L 8 118 L 8 172 Z" fill={P.accent} stroke={P.ink} strokeWidth={3} strokeLinejoin="round" />
        <circle cx={-8} cy={145} r={8} fill={P.mango} stroke={P.ink} strokeWidth={2} />
      </g>

      {/* NaHCO3 tag */}
      <rect x={30} y={292} width={118} height={22} rx={10} fill={hasBicarbonate ? P.leafSoft : P.sand} stroke={P.ink} strokeWidth={1.8} />
      <text x={89} y={307} textAnchor="middle" fill={P.ink} fontSize={9.5} fontWeight={700}>
        {hasBicarbonate ? 'NaHCO₃ added ✓' : 'Plain water (low CO₂)'}
      </text>
    </svg>
  );
}

export default function HydrillaBench(props: ApparatusContract) {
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

  const spec = useMemo(() => generateHydrillaSpec(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickHydrillaViva(seed, mode), [seed, mode]);

  const [hasBicarbonate, setHasBicarbonate] = useState(false);
  const [hasFunnelSetup, setHasFunnelSetup] = useState(false);
  const [distanceCm, setDistanceCm] = useState<number>(30);
  const [lastCount, setLastCount] = useState<number | null>(null);
  const [gasCollected, setGasCollected] = useState(0);
  const [splinterLit, setSplinterLit] = useState(false);
  const [trials, setTrials] = useState<HydrillaTrialEntry[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [vivaSelected, setVivaSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [readiness, setReadiness] = useState<readonly BotanyReadinessCheck[]>([]);
  const serialRef = useRef(1);

  const coach = useCoachEngine({ steps: HYDRILLA_COACH_STEPS, mode, playSound: !isExam });

  const clampedDemo = Math.min(Math.max(0, demoStepIndex), HYDRILLA_DEMO_FRAMES.length - 1);
  const demoFrame = HYDRILLA_DEMO_FRAMES[clampedDemo] ?? HYDRILLA_DEMO_FRAMES[0];

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemo,
      totalSteps: HYDRILLA_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemo >= HYDRILLA_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemo, demoFrame, onAutoDemoStateChange]);

  const activeBicarb = isDemo ? demoFrame.hasBicarbonate : hasBicarbonate;
  const activeFunnel = isDemo ? demoFrame.hasFunnelSetup : hasFunnelSetup;
  const activeDist = isDemo ? demoFrame.distanceCm : distanceCm;
  const activeGas = isDemo ? demoFrame.gasCollected : gasCollected;
  const activeSplinter = isDemo ? demoFrame.splinterLit : splinterLit;
  const liveRate = bubblesPerMinuteAt(spec, activeDist, {
    hasBicarbonate: activeBicarb,
    hasFunnelSetup: activeFunnel,
  });

  const chartPoints = useMemo(() => {
    if (isDemo) {
      return demoFrame.loggedDistances.map((d) => ({
        x: lightIntensityForDistance(d),
        y: bubblesPerMinuteAt(spec, d, { hasBicarbonate: true, hasFunnelSetup: true }),
      }));
    }
    return trials.map((t) => ({ x: lightIntensityForDistance(t.distanceCm), y: t.bubblesPerMin }));
  }, [isDemo, demoFrame, spec, trials]);

  const handleCountMinute = () => {
    if (isDemo || submitted) return;
    if (!hasFunnelSetup) {
      setFeedback('Arrange the Hydrilla twigs under the inverted funnel first.');
      playSfx('alla-thud');
      return;
    }
    const rate = bubblesPerMinuteAt(spec, distanceCm, { hasBicarbonate, hasFunnelSetup });
    setLastCount(rate);
    setGasCollected((g) => Math.min(100, g + Math.max(8, Math.round(rate * 0.8))));
    setFeedback(
      hasBicarbonate
        ? `Counted ${rate} O₂ bubbles/min at ${distanceCm} cm. Save this trial to plot it.`
        : `Only ${rate} bubble(s)/min — plain water is starved of dissolved CO₂! Add NaHCO₃.`,
    );
    playSfx(hasBicarbonate ? 'pop-bubble' : 'alla-thud');
  };

  const handleSaveTrial = () => {
    if (isDemo || submitted || lastCount === null) return;
    const entry: HydrillaTrialEntry = { distanceCm, bubblesPerMin: lastCount };
    setTrials((prev) => [...prev.filter((t) => t.distanceCm !== distanceCm), entry]);
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(props.labId, serialRef.current++, timestamp),
      labId: props.labId,
      timestamp,
      values: {
        trial: hasBicarbonate ? '1% NaHCO₃ + lamp' : 'Plain water (no NaHCO₃)',
        lamp_distance: distanceCm,
        bubbles_per_min: lastCount,
        remarks: `I ≈ ${lightIntensityForDistance(distanceCm)} (rel. 1000/d²)`,
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');
    setFeedback(`Saved trial: ${distanceCm} cm → ${lastCount} bubbles/min.`);
    playSfx('ding-sparkle');
  };

  const handleSplinter = () => {
    if (isDemo || submitted) return;
    if (gasCollected < 15) {
      setFeedback('Not enough gas collected yet — run a bubble count trial first.');
      playSfx('alla-thud');
      return;
    }
    setSplinterLit(true);
    setFeedback('Glowing splinter rekindled brightly — confirms evolved gas is Oxygen (O₂).');
    playSfx('ding-sparkle');
    onActionEvent('endpoint_reached');
  };

  const handleReset = () => {
    if (isDemo) return;
    setHasBicarbonate(false);
    setHasFunnelSetup(false);
    setDistanceCm(30);
    setLastCount(null);
    setGasCollected(0);
    setSplinterLit(false);
    setTrials([]);
    setFeedback(null);
    setVivaSelected(null);
    setSubmitted(false);
    setReadiness([]);
    onActionEvent('reset');
  };

  const handleSubmit = () => {
    if (isDemo || submitted) return;
    const result = gradeHydrillaAttempt({
      spec,
      hasBicarbonate,
      hasFunnelSetup,
      splinterPassed: splinterLit,
      trials,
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

  const currentCoachStep = HYDRILLA_COACH_STEPS[coach.state.stepIndex] ?? HYDRILLA_COACH_STEPS[0];

  return (
    <div className="flex flex-col gap-4" data-botany-bench="hydrilla">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
            Hydrilla Oxygen Evolution Bench
          </p>
          <p className="font-display text-lg font-bold text-ink">
            Measure bubble rate vs lamp distance &amp; confirm O₂
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">
            Step {isDemo ? clampedDemo + 1 : coach.state.stepIndex + 1} /{' '}
            {isDemo ? HYDRILLA_DEMO_FRAMES.length : HYDRILLA_COACH_STEPS.length}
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
              <Button variant="secondary" size="sm" onClick={coach.next} disabled={coach.state.stepIndex >= HYDRILLA_COACH_STEPS.length - 1} aria-label="Next guide step">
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
          <HydrillaBenchSvg
            hasBicarbonate={activeBicarb}
            hasFunnelSetup={activeFunnel}
            distanceCm={activeDist}
            gasCollected={activeGas}
            splinterLit={activeSplinter}
            bubbleRate={liveRate}
          />

          <div
            id="hyd-controls"
            className="flex flex-col gap-3 rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeBicarb}
                onClick={() => {
                  setHasBicarbonate(true);
                  playSfx('pop-bubble');
                }}
              >
                {activeBicarb ? '✓ NaHCO₃ added' : 'Add NaHCO₃ pinch'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || activeFunnel}
                onClick={() => {
                  setHasFunnelSetup(true);
                  playSfx('tactile-clack');
                  onActionEvent('setup_complete');
                }}
              >
                {activeFunnel ? '✓ Funnel & Hydrilla fitted' : 'Fit Hydrilla funnel'}
              </Button>
            </div>

            <div id="hyd-lamp-slider" className="flex flex-col gap-1.5">
              <p className="text-xs font-bold text-ink">
                Lamp distance: <span className="font-mono">{activeDist} cm</span> (I ≈{' '}
                <span className="font-mono">{lightIntensityForDistance(activeDist)}</span>)
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {HYDRILLA_DISTANCES_CM.map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={isDemo || submitted}
                    onClick={() => {
                      setDistanceCm(d);
                      setLastCount(null);
                      playSfx('tactile-clack');
                    }}
                    className={`min-h-11 rounded-xl border-[2px] border-ink font-mono text-xs font-bold ${
                      activeDist === d
                        ? 'bg-[#FFD83B] text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]'
                        : 'bg-elevated text-ink'
                    }`}
                    aria-pressed={activeDist === d}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button size="sm" disabled={isDemo || submitted} onClick={handleCountMinute}>
                Count 1 min
              </Button>
              <Button
                id="hyd-log-btn"
                variant="secondary"
                size="sm"
                disabled={isDemo || submitted || lastCount === null}
                onClick={handleSaveTrial}
              >
                Save trial row
              </Button>
            </div>

            <Button
              id="hyd-splinter-btn"
              variant="secondary"
              size="sm"
              disabled={isDemo || submitted || activeSplinter}
              onClick={handleSplinter}
            >
              {activeSplinter ? '✓ Splinter rekindled (O₂)' : 'Test gas with glowing splinter'}
            </Button>

            {lastCount !== null && (
              <p className="rounded-xl border-[2px] border-ink bg-elevated px-3 py-2 font-mono text-xs font-bold text-ink">
                1-min count at {distanceCm} cm: {lastCount} bubbles/min
              </p>
            )}
            {feedback && <p className="text-xs font-bold text-ink-2">{feedback}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]">
            <GraphPanel
              points={chartPoints}
              title="Rate vs Light Intensity (1000 / d²)"
              xLabel="Light intensity (rel. units)"
              yLabel="O₂ bubbles / min"
              showBestFit={false}
              ariaLabel="Plot of oxygen bubbles per minute versus relative light intensity"
            />
            {trials.length > 0 && (
              <p className="mt-2 text-xs font-semibold text-ink-2">
                Logged {trials.length} trial(s).{' '}
                {(!isExam || submitted) && 'Notice the rate rising quickly and flattening at high intensity.'}
              </p>
            )}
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
                    name={`hyd-viva-${props.labId}`}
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
            <Button id="hyd-submit-btn" size="lg" onClick={handleSubmit}>
              Submit Attempt
            </Button>
          )}
        </div>
      </div>

      {submitted && (
        <div className="rounded-2xl border-[3px] border-ink bg-elevated p-4 shadow-[0_4px_0_var(--shadow-ink)]">
          <p className="font-display text-lg font-bold text-ink">
            Run Reveal — Saturation Vmax ≈ <span className="font-mono">{spec.vmax}</span> bubbles/min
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
