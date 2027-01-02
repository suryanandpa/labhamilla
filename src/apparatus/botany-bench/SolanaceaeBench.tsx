/**
 * bot-06 Family Solanaceae — Interactive Floral Diagram & Floral Formula Bench (MIT License).
 *
 * Thick #1A1412 ink outlines, hard comic offset shadows, warm + botany palette (zero blue),
 * stacked-row 360px option grids, controlled Watch How sync, and strict Exam Test DOM guard.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, RotateCcw, Trash2 } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { playSfx } from '@/utils/sfx';
import {
  BOTANY_PALETTE as P,
  coachText,
  type BotanyReadinessCheck,
} from './shared';
import {
  FORMULA_TOKEN_PALETTE,
  SOLANACEAE_CHARACTER_SPECS,
  SOLANACEAE_COACH_STEPS,
  SOLANACEAE_DEMO_FRAMES,
  WHORL_LABELS,
  WHORL_ORDER,
  countCorrectCharacters,
  formatFormulaFromTokens,
  generateSolanaceaeSpecimen,
  gradeSolanaceaeAttempt,
  isSolanaceaeFormulaCorrect,
  pickSolanaceaeViva,
  type CharacterAnswers,
  type WhorlId,
} from './solanaceaeLab';

function polar(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function petalArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  sweep: 0 | 1 = 1,
): string {
  const a = polar(cx, cy, r, startDeg);
  const b = polar(cx, cy, r, endDeg);
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A ${r} ${r} 0 0 ${sweep} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

interface DiagramProps {
  placed: readonly WhorlId[];
  characters: CharacterAnswers;
  petalHex: string;
  isExam: boolean;
  onToggleWhorl: (id: WhorlId) => void;
}

function FloralDiagramSvg({ placed, characters, petalHex, isExam, onToggleWhorl }: DiagramProps) {
  const cx = 210;
  const cy = 206;
  const has = (id: WhorlId) => placed.includes(id);

  const sepalAngles = [0, 72, 144, 216, 288];
  const petalAngles = [36, 108, 180, 252, 324];
  const stamenAngles = [0, 72, 144, 216, 288];

  const calyxFused = characters.calyxFusion === 'gamosepalous';
  const calyxWrong = characters.calyxFusion === 'polysepalous' || characters.calyxFusion === 'four-free';
  const corollaFused = characters.corollaFusion === 'gamopetalous';
  const stamenEpipetalous = characters.stamenAttachment === 'epipetalous';
  const ovaryOblique = characters.ovarySeptum === 'superior-oblique';
  const ovaryInferior = characters.ovarySeptum === 'inferior-straight';

  return (
    <svg
      id="sol-diagram-svg"
      viewBox="0 0 420 400"
      role="img"
      aria-label="Interactive floral diagram stage"
      className="mx-auto block w-full max-w-[440px] rounded-2xl border-[3px] border-ink bg-card shadow-[0_4px_0_var(--shadow-ink)]"
    >
      {/* Clean clinical botany bench mat */}
      <rect x={14} y={14} width={392} height={372} rx={14} fill={P.matSage} stroke={P.ink} strokeWidth={2.5} />
      <text
        x={210}
        y={36}
        textAnchor="middle"
        fill={P.ink}
        fontSize={12}
        fontWeight={700}
        fontFamily="'Nunito', sans-serif"
      >
        {isExam ? 'Floral Diagram Bench (posterior side at top)' : 'Floral Diagram — Odd sepal faces mother axis'}
      </text>

      {/* Subtle drafting guides */}
      <circle cx={cx} cy={cy} r={134} fill="none" stroke={P.rulerEdge} strokeWidth={1.2} strokeDasharray="5 5" />
      <circle cx={cx} cy={cy} r={96} fill="none" stroke={P.rulerEdge} strokeWidth={1.2} strokeDasharray="5 5" />
      <circle cx={cx} cy={cy} r={62} fill="none" stroke={P.rulerEdge} strokeWidth={1.2} strokeDasharray="4 4" />

      {/* 1. Mother axis dot (posterior top) */}
      {has('axis') && (
        <g onClick={() => onToggleWhorl('axis')} className="cursor-pointer">
          <circle cx={cx} cy={56} r={9} fill={P.ink} />
          <circle cx={cx} cy={56} r={15} fill="none" stroke={P.ink} strokeWidth={2} />
        </g>
      )}

      {/* 2. Calyx (5 sepals, odd sepal posterior) */}
      {has('calyx') && (
        <g onClick={() => onToggleWhorl('calyx')} className="cursor-pointer">
          {sepalAngles.map((deg, idx) => {
            if (characters.calyxFusion === 'four-free' && idx === 4) return null;
            const start = deg - 29;
            const end = deg + 29;
            const mid = polar(cx, cy, 144, deg);
            const left = polar(cx, cy, 128, start);
            const right = polar(cx, cy, 128, end);
            const d = `M ${left.x.toFixed(1)} ${left.y.toFixed(1)} Q ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${right.x.toFixed(1)} ${right.y.toFixed(1)} ${petalArcPath(cx, cy, 128, end, start, 0).replace(/^M/, 'L')} Z`;
            return (
              <path
                key={deg}
                d={d}
                fill={calyxWrong ? P.alertSoft : P.sepal}
                stroke={P.ink}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            );
          })}
          {/* Fusion arcs when gamosepalous */}
          {calyxFused &&
            sepalAngles.map((deg) => (
              <path
                key={`kf-${deg}`}
                d={petalArcPath(cx, cy, 136, deg + 25, deg + 47)}
                fill="none"
                stroke={P.sepalDark}
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            ))}
        </g>
      )}

      {/* 3. Corolla (5 petals alternating with sepals) */}
      {has('corolla') && (
        <g onClick={() => onToggleWhorl('corolla')} className="cursor-pointer">
          {petalAngles.map((deg, idx) => {
            if (characters.corollaFusion === 'three-united' && idx >= 3) return null;
            const start = deg - 28;
            const end = deg + 28;
            const tip = polar(cx, cy, 114, deg);
            const left = polar(cx, cy, 86, start);
            const right = polar(cx, cy, 86, end);
            const d = `M ${left.x.toFixed(1)} ${left.y.toFixed(1)} Q ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} ${right.x.toFixed(1)} ${right.y.toFixed(1)} Q ${cx} ${cy} ${left.x.toFixed(1)} ${left.y.toFixed(1)} Z`;
            return (
              <path
                key={deg}
                d={d}
                fill={petalHex}
                stroke={P.ink}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            );
          })}
          {corollaFused &&
            petalAngles.map((deg) => (
              <path
                key={`cf-${deg}`}
                d={petalArcPath(cx, cy, 98, deg + 24, deg + 48)}
                fill="none"
                stroke={P.ink}
                strokeWidth={2.5}
                strokeDasharray="3 2"
              />
            ))}
        </g>
      )}

      {/* 4. Androecium (5 epipetalous stamens alternating with petals) */}
      {has('androecium') && (
        <g onClick={() => onToggleWhorl('androecium')} className="cursor-pointer">
          {stamenAngles.map((deg, idx) => {
            if (characters.stamenAttachment === 'didynamous' && idx === 4) return null;
            const antherPos = polar(cx, cy, characters.stamenAttachment === 'free-opposite' ? 66 : 62, deg);
            const shifted = characters.stamenAttachment === 'free-opposite' ? deg + 36 : deg;
            const pos = characters.stamenAttachment === 'free-opposite' ? polar(cx, cy, 66, shifted) : antherPos;
            const petalAttach = polar(cx, cy, 86, deg);
            return (
              <g key={deg}>
                {stamenEpipetalous && (
                  <line
                    x1={pos.x}
                    y1={pos.y}
                    x2={petalAttach.x}
                    y2={petalAttach.y}
                    stroke={P.antherDeep}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                )}
                {/* Dithecous bilobed anther glyph */}
                <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) rotate(${shifted})`}>
                  <ellipse cx={-5} cy={0} rx={5.5} ry={7.5} fill={P.anther} stroke={P.ink} strokeWidth={2.2} />
                  <ellipse cx={5} cy={0} rx={5.5} ry={7.5} fill={P.anther} stroke={P.ink} strokeWidth={2.2} />
                </g>
              </g>
            );
          })}
        </g>
      )}

      {/* 5. Gynoecium (bicarpellary syncarpous ovary, oblique septum + swollen axile placenta) */}
      {has('gynoecium') && (
        <g onClick={() => onToggleWhorl('gynoecium')} className="cursor-pointer">
          <g transform={`translate(${cx}, ${cy}) rotate(${ovaryOblique ? -36 : 0})`}>
            <circle
              cx={0}
              cy={0}
              r={32}
              fill={ovaryInferior ? P.alertSoft : P.ovary}
              stroke={P.ink}
              strokeWidth={3.2}
            />
            {characters.ovarySeptum !== 'monocarpellary' && (
              <>
                <line x1={-31} y1={0} x2={31} y2={0} stroke={P.ink} strokeWidth={2.8} />
                {/* Swollen axile placenta */}
                <ellipse cx={0} cy={-4} rx={12} ry={6} fill={P.ovarySoft} stroke={P.ink} strokeWidth={2} />
                <ellipse cx={0} cy={4} rx={12} ry={6} fill={P.ovarySoft} stroke={P.ink} strokeWidth={2} />
                {/* Anatropous ovules */}
                {[-7, -2, 3, 8].map((ox) => (
                  <g key={ox}>
                    <circle cx={ox} cy={-10} r={3} fill={P.ovule} stroke={P.ink} strokeWidth={1.3} />
                    <circle cx={ox} cy={10} r={3} fill={P.ovule} stroke={P.ink} strokeWidth={1.3} />
                  </g>
                ))}
              </>
            )}
            {characters.ovarySeptum === 'monocarpellary' && (
              <circle cx={-12} cy={0} r={5} fill={P.ovule} stroke={P.ink} strokeWidth={1.8} />
            )}
          </g>
        </g>
      )}

      {/* Empty prompt */}
      {placed.length === 0 && (
        <g>
          <rect x={95} y={182} width={230} height={48} rx={12} fill={P.cream} stroke={P.ink} strokeWidth={2.5} />
          <text
            x={210}
            y={211}
            textAnchor="middle"
            fill={P.ink}
            fontSize={13}
            fontWeight={700}
            fontFamily="'Fredoka', 'Nunito', sans-serif"
          >
            Tap whorl chips below to begin
          </text>
        </g>
      )}

      {/* Bottom status pill (exam-safe: counts only, never names answer) */}
      <rect x={122} y={352} width={176} height={26} rx={13} fill={P.cream} stroke={P.ink} strokeWidth={2} />
      <text
        x={210}
        y={369}
        textAnchor="middle"
        fill={P.ink}
        fontSize={11.5}
        fontWeight={700}
        fontFamily="'JetBrains Mono', monospace"
      >
        {placed.length}/{WHORL_ORDER.length} whorls placed
      </text>
    </svg>
  );
}

export default function SolanaceaeBench(props: ApparatusContract) {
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

  const specimen = useMemo(() => generateSolanaceaeSpecimen(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickSolanaceaeViva(seed, mode, specimen), [seed, mode, specimen]);

  const [placedWhorls, setPlacedWhorls] = useState<WhorlId[]>([]);
  const [characters, setCharacters] = useState<CharacterAnswers>({});
  const [formulaTokens, setFormulaTokens] = useState<string[]>([]);
  const [savedRows, setSavedRows] = useState<number>(0);
  const [vivaSelected, setVivaSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [readiness, setReadiness] = useState<readonly BotanyReadinessCheck[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const serialRef = useRef(1);

  const coach = useCoachEngine({ steps: SOLANACEAE_COACH_STEPS, mode, playSound: !isExam });

  /* Controlled Watch How sync */
  const clampedDemo = Math.min(Math.max(0, demoStepIndex), SOLANACEAE_DEMO_FRAMES.length - 1);
  const demoFrame = SOLANACEAE_DEMO_FRAMES[clampedDemo] ?? SOLANACEAE_DEMO_FRAMES[0];

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemo,
      totalSteps: SOLANACEAE_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemo >= SOLANACEAE_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemo, demoFrame, onAutoDemoStateChange]);

  const activeWhorls = isDemo ? demoFrame.placedWhorls : placedWhorls;
  const activeCharacters = isDemo ? demoFrame.characters : characters;
  const activeFormula = isDemo ? demoFrame.formulaTokens : formulaTokens;
  const formulaCheck = useMemo(() => isSolanaceaeFormulaCorrect(activeFormula), [activeFormula]);

  const toggleWhorl = (id: WhorlId) => {
    if (isDemo || submitted) return;
    playSfx('pop-bubble');
    setPlacedWhorls((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      if (next.length === WHORL_ORDER.length) {
        onActionEvent('setup_complete');
        onCoachEvent('setup_complete');
      }
      return next;
    });
    setFeedback(null);
  };

  const setCharacter = (specId: string, value: string) => {
    if (isDemo || submitted) return;
    playSfx('tactile-clack');
    setCharacters((prev) => ({ ...prev, [specId]: value }));
    setFeedback(null);
  };

  const pushFormulaToken = (tokenId: string) => {
    if (isDemo || submitted) return;
    playSfx('tactile-clack');
    setFormulaTokens((prev) => (prev.includes(tokenId) ? prev.filter((item) => item !== tokenId) : [...prev, tokenId]));
  };

  const handleSaveObservations = () => {
    if (isDemo || submitted) return;
    const summary = SOLANACEAE_CHARACTER_SPECS.map((spec) => {
      const chosen = spec.options.find((opt) => opt.value === characters[spec.id]);
      return `${spec.label}: ${chosen ? chosen.label : 'not selected'}`;
    }).join(' | ');
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(props.labId, serialRef.current++, timestamp),
      labId: props.labId,
      timestamp,
      values: {
        character: `${placedWhorls.length}/${WHORL_ORDER.length} whorls`,
        observation: summary,
        example: formatFormulaFromTokens(formulaTokens) || '—',
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');
    setSavedRows((n) => n + 1);
    setFeedback('Saved whorl observations to the Observations tab.');
    playSfx('ding-sparkle');
  };

  const handleSubmit = () => {
    if (isDemo || submitted) return;
    const result = gradeSolanaceaeAttempt({
      specimen,
      placedWhorls,
      characters,
      savedRowsCount: savedRows,
      formulaTokens,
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

  const handleReset = () => {
    if (isDemo) return;
    setPlacedWhorls([]);
    setCharacters({});
    setFormulaTokens([]);
    setSavedRows(0);
    setVivaSelected(null);
    setSubmitted(false);
    setReadiness([]);
    setFeedback(null);
    onActionEvent('reset');
  };

  const correctChars = countCorrectCharacters(activeCharacters);
  const currentCoachStep = SOLANACEAE_COACH_STEPS[coach.state.stepIndex] ?? SOLANACEAE_COACH_STEPS[0];

  return (
    <div className="flex flex-col gap-4" data-botany-bench="solanaceae">
      {/* Specimen header: exam-safe (never prints specimen name/clues during active exam) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
            {isExam ? 'Exam Unknown Flower' : 'Dissection Specimen'}
          </p>
          <p className="font-display text-lg font-bold text-ink">
            {isExam && !submitted
              ? 'Dissect the flower outside-in and build its diagram & formula'
              : `${specimen.name} — ${specimen.commonName}`}
          </p>
          {(!isExam || submitted) && (
            <p className="text-xs font-semibold text-ink-2">
              {specimen.petalLabel} · {specimen.aestivation} · fruit: {specimen.fruit}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">
            Step {isDemo ? clampedDemo + 1 : coach.state.stepIndex + 1} /{' '}
            {isDemo ? SOLANACEAE_DEMO_FRAMES.length : SOLANACEAE_COACH_STEPS.length}
          </Badge>
          {!isDemo && (
            <Button variant="secondary" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Clear bench
            </Button>
          )}
        </div>
      </div>

      {/* Inline Guided coach card */}
      {!isExam && !isDemo && (
        <div className="flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-card px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm font-bold text-ink">
              <PunchText text={coachText(currentCoachStep.text)} />
            </p>
            <div className="flex shrink-0 gap-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={coach.back}
                disabled={coach.state.stepIndex === 0}
                aria-label="Previous guide step"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={coach.next}
                disabled={coach.state.stepIndex >= SOLANACEAE_COACH_STEPS.length - 1}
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

      {/* Main workspace grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Floral Diagram SVG + whorl placement tray */}
        <div className="flex flex-col gap-3">
          <FloralDiagramSvg
            placed={activeWhorls}
            characters={activeCharacters}
            petalHex={specimen.petalHex}
            isExam={isExam && !submitted}
            onToggleWhorl={toggleWhorl}
          />

          <div
            id="sol-whorl-tray"
            className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-ink-3">
              Toggle whorls on diagram
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {WHORL_ORDER.map((id) => {
                const on = activeWhorls.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isDemo || submitted}
                    onClick={() => toggleWhorl(id)}
                    className={`min-h-11 rounded-xl border-[2.5px] border-ink px-3 py-2 text-left text-sm font-bold transition-transform active:translate-y-[2px] ${
                      on
                        ? 'bg-[var(--subject-soft)] text-ink shadow-[0_2px_0_var(--shadow-ink)]'
                        : 'bg-elevated text-ink-2 shadow-[0_3px_0_var(--shadow-ink)]'
                    }`}
                    aria-pressed={on}
                  >
                    {on ? '✓ ' : '+ '}
                    {WHORL_LABELS[id]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Characters + Formula builder + Viva */}
        <div className="flex flex-col gap-3">
          <div
            id="sol-char-panel"
            className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
                Floral Characters
              </p>
              {(!isExam || submitted) && (
                <Badge tone={correctChars === 4 ? 'ok' : 'neutral'}>{correctChars}/4 accurate</Badge>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {SOLANACEAE_CHARACTER_SPECS.map((spec) => (
                <fieldset key={spec.id} className="min-w-0">
                  <legend className="mb-1 text-sm font-bold text-ink">{spec.label}</legend>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {spec.options.map((opt) => {
                      const selected = activeCharacters[spec.id] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={isDemo || submitted}
                          onClick={() => setCharacter(spec.id, opt.value)}
                          className={`min-h-11 min-w-0 break-words rounded-xl border-[2px] border-ink px-2.5 py-2 text-left text-xs font-bold leading-snug ${
                            selected
                              ? 'bg-[var(--subject-soft)] text-ink shadow-[0_2px_0_var(--shadow-ink)]'
                              : 'bg-elevated text-ink-2'
                          }`}
                          aria-pressed={selected}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                id="sol-log-btn"
                variant="secondary"
                size="sm"
                onClick={handleSaveObservations}
                disabled={isDemo || submitted}
              >
                Save observations
              </Button>
              {feedback && <span className="text-xs font-bold text-ink-2">{feedback}</span>}
            </div>
          </div>

          <div
            id="sol-formula-panel"
            className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
                Floral Formula Builder
              </p>
              {!isDemo && !submitted && (
                <button
                  type="button"
                  onClick={() => setFormulaTokens([])}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border-[2px] border-ink bg-elevated px-3 text-xs font-bold text-ink"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>

            <div
              className="mb-2 min-h-12 rounded-xl border-[2.5px] border-ink bg-elevated px-3 py-2 font-mono text-base font-bold text-ink"
              aria-live="polite"
            >
              {activeFormula.length > 0 ? formatFormulaFromTokens(activeFormula) : 'Tap chips in order…'}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FORMULA_TOKEN_PALETTE.map((token) => {
                const picked = activeFormula.includes(token.id);
                return (
                  <button
                    key={token.id}
                    type="button"
                    disabled={isDemo || submitted}
                    aria-label={token.ariaLabel}
                    aria-pressed={picked}
                    onClick={() => pushFormulaToken(token.id)}
                    className={`min-h-11 min-w-11 rounded-xl border-[2px] border-ink px-2.5 py-1.5 font-mono text-sm font-bold ${
                      picked
                        ? 'bg-[#FFD83B] text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]'
                        : 'bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)]'
                    }`}
                  >
                    {token.label}
                  </button>
                );
              })}
            </div>

            {(!isExam || submitted) && (
              <p className="mt-2 text-xs font-bold text-ink-2">{formulaCheck.reason}</p>
            )}
          </div>

          {/* Quick Viva */}
          <div className="rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]">
            <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-3">
              Quick Viva
            </p>
            <p className="mb-2 text-sm font-bold text-ink">{vivaPrompt.question}</p>
            <div className="flex flex-col gap-1.5">
              {vivaPrompt.options.map((option, idx) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border-[2px] border-ink bg-elevated px-3 py-2 text-xs font-bold text-ink"
                >
                  <input
                    type="radio"
                    name={`sol-viva-${props.labId}`}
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
            <Button id="sol-submit-btn" size="lg" onClick={handleSubmit}>
              Submit Attempt
            </Button>
          )}
        </div>
      </div>

      {/* Post-submit reveal card (strictly absent during active Exam Test) */}
      {submitted && (
        <div className="rounded-2xl border-[3px] border-ink bg-elevated p-4 shadow-[0_4px_0_var(--shadow-ink)]">
          <p className="font-display text-lg font-bold text-ink">
            Specimen Reveal: {specimen.name} ({specimen.commonName})
          </p>
          <p className="mt-1 text-sm font-bold text-ink-2">
            Canonical formula: <span className="font-mono">⊕ ⚥ K(5) C(5) A5 G̲(2)</span> (epipetalous arc{' '}
            <span className="font-mono">C⌒A</span>). {specimen.economicNote}
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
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
