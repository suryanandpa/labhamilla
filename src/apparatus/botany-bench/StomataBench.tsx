/**
 * bot-10 Stomata Distribution — Interactive Epidermal Peel Bench (MIT License).
 *
 * Thick #1A1412 ink outlines, hard comic offset shadows, warm + botany palette (zero blue),
 * authentic procedural SVG dicot (bean-shaped guard cells) & monocot (dumbbell-shaped guard cells)
 * peels, clickable stomata tally dots, controlled Watch How sync, and strict Exam Test DOM guard.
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
  PEEL_ORDER,
  STOMATA_COACH_STEPS,
  STOMATA_DEMO_FRAMES,
  generateStomataDataset,
  gradeStomataAttempt,
  pickStomataViva,
  stomatalIndexFor,
  type PeelData,
  type PeelId,
} from './stomataLab';

interface EyepieceProps {
  peel: PeelData;
  markedIndices: readonly number[];
  onToggleStoma: (index: number) => void;
  disabled: boolean;
}

function PeelEyepieceSvg({ peel, markedIndices, onToggleStoma, disabled }: EyepieceProps) {
  const isMonocot = peel.leafType === 'monocot';
  const rows = [52, 92, 132, 172, 212, 252];
  const cols = [44, 90, 136, 182, 228, 274];

  return (
    <svg
      id="sto-eyepiece"
      viewBox="0 0 320 320"
      role="img"
      aria-label={`${peel.label} epidermal peel field`}
      className="mx-auto block w-full max-w-[360px] rounded-2xl border-[3px] border-ink bg-card p-2 shadow-[0_4px_0_var(--shadow-ink)]"
    >
      <defs>
        <clipPath id={`sto-clip-${peel.id}`}>
          <circle cx={160} cy={160} r={140} />
        </clipPath>
      </defs>

      {/* Outer microscope ring */}
      <circle cx={160} cy={160} r={148} fill={P.ink} />
      <circle cx={160} cy={160} r={140} fill={P.leafSoft} />

      <g clipPath={`url(#sto-clip-${peel.id})`}>
        {/* Epidermal background cells: parallel rectangles (monocot) vs wavy curves (dicot) */}
        {isMonocot
          ? rows.map((y) =>
              cols.map((x) => (
                <rect
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  width={44}
                  height={38}
                  rx={3}
                  fill="none"
                  stroke={P.sepal}
                  strokeWidth={1.6}
                  opacity={0.7}
                />
              )),
            )
          : rows.map((y, rIdx) => (
              <path
                key={y}
                d={`M 10 ${y} Q 50 ${y + (rIdx % 2 === 0 ? 14 : -14)} 95 ${y} T 185 ${y} T 275 ${y} T 320 ${y}`}
                fill="none"
                stroke={P.sepal}
                strokeWidth={1.8}
                opacity={0.65}
              />
            ))}

        {/* Stomata */}
        {peel.stomataCoords.map((pt, idx) => {
          const marked = markedIndices.includes(idx);
          return (
            <g
              key={idx}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={() => !disabled && onToggleStoma(idx)}
              className={disabled ? '' : 'cursor-pointer'}
              role="button"
              aria-label={`Stoma ${idx + 1}${marked ? ' counted' : ''}`}
            >
              {isMonocot ? (
                <>
                  {/* Dumbbell-shaped grass guard cells */}
                  <rect x={-11} y={-5} width={9} height={10} rx={3} fill={P.leaf} stroke={P.ink} strokeWidth={1.5} />
                  <rect x={2} y={-5} width={9} height={10} rx={3} fill={P.leaf} stroke={P.ink} strokeWidth={1.5} />
                  <line x1={0} y1={-4} x2={0} y2={4} stroke={P.ink} strokeWidth={2} />
                </>
              ) : (
                <>
                  {/* Bean-shaped dicot guard cells */}
                  <ellipse cx={-5.5} cy={0} rx={5.5} ry={9.5} fill={P.leaf} stroke={P.ink} strokeWidth={1.6} />
                  <ellipse cx={5.5} cy={0} rx={5.5} ry={9.5} fill={P.leaf} stroke={P.ink} strokeWidth={1.6} />
                  <ellipse cx={0} cy={0} rx={1.8} ry={5} fill={P.ink} />
                </>
              )}
              {marked && (
                <circle cx={9} cy={-9} r={5.5} fill={P.mango} stroke={P.ink} strokeWidth={1.4} />
              )}
            </g>
          );
        })}
      </g>

      <circle cx={160} cy={160} r={140} fill="none" stroke={P.ink} strokeWidth={3} />
    </svg>
  );
}

interface PeelFormState {
  stomata: string;
  epidermal: string;
  area: string;
  si: string;
}

const EMPTY_PEEL_FORM: PeelFormState = { stomata: '', epidermal: '', area: '', si: '' };

export default function StomataBench(props: ApparatusContract) {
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

  const dataset = useMemo(() => generateStomataDataset(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(() => pickStomataViva(seed, mode), [seed, mode]);

  const [activePeel, setActivePeel] = useState<PeelId>('dicot-lower');
  const [inspected, setInspected] = useState<PeelId[]>(['dicot-lower']);
  const [markedByPeel, setMarkedByPeel] = useState<Record<PeelId, number[]>>({
    'dicot-lower': [],
    'dicot-upper': [],
    'monocot-lower': [],
    'monocot-upper': [],
  });
  const [forms, setForms] = useState<Record<PeelId, PeelFormState>>({
    'dicot-lower': EMPTY_PEEL_FORM,
    'dicot-upper': EMPTY_PEEL_FORM,
    'monocot-lower': EMPTY_PEEL_FORM,
    'monocot-upper': EMPTY_PEEL_FORM,
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [vivaSelected, setVivaSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [readiness, setReadiness] = useState<readonly BotanyReadinessCheck[]>([]);
  const serialRef = useRef(1);

  const coach = useCoachEngine({ steps: STOMATA_COACH_STEPS, mode, playSound: !isExam });

  const clampedDemo = Math.min(Math.max(0, demoStepIndex), STOMATA_DEMO_FRAMES.length - 1);
  const demoFrame = STOMATA_DEMO_FRAMES[clampedDemo] ?? STOMATA_DEMO_FRAMES[0];

  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemo,
      totalSteps: STOMATA_DEMO_FRAMES.length,
      caption: demoFrame.caption,
      finished: clampedDemo >= STOMATA_DEMO_FRAMES.length - 1,
    });
  }, [isDemo, clampedDemo, demoFrame, onAutoDemoStateChange]);

  const currentPeelId = isDemo ? demoFrame.activePeel : activePeel;
  const peel = dataset.peels[currentPeelId];
  const marked = markedByPeel[currentPeelId];

  const selectPeel = (id: PeelId) => {
    if (isDemo || submitted) return;
    setActivePeel(id);
    setInspected((prev) => (prev.includes(id) ? prev : [...prev, id]));
    playSfx('tactile-clack');
  };

  const toggleStoma = (idx: number) => {
    if (isDemo || submitted) return;
    playSfx('pop-bubble');
    setMarkedByPeel((prev) => {
      const curr = prev[currentPeelId];
      const next = curr.includes(idx) ? curr.filter((i) => i !== idx) : [...curr, idx];
      return { ...prev, [currentPeelId]: next };
    });
  };

  const updateForm = (key: keyof PeelFormState, value: string) => {
    setForms((prev) => ({
      ...prev,
      [currentPeelId]: {
        ...prev[currentPeelId],
        [key]: value,
      },
    }));
  };

  const handleSaveRow = () => {
    if (isDemo || submitted) return;
    const f = forms[currentPeelId];
    const s = parseFiniteNumber(f.stomata);
    const e = parseFiniteNumber(f.epidermal);
    const a = parseFiniteNumber(f.area);
    const si = parseFiniteNumber(f.si);
    if (s === null || e === null || a === null || si === null) {
      setFeedback('Fill S, E, field area (mm²) and stomatal index (%) before saving.');
      playSfx('alla-thud');
      return;
    }
    const timestamp = Date.now();
    const record: ObservationRecord = {
      id: createObservationId(props.labId, serialRef.current++, timestamp),
      labId: props.labId,
      timestamp,
      values: {
        surface: peel.label,
        stomata: s,
        epidermal_cells: e,
        field_area: a,
        stomatal_index: si,
      },
    };
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');
    setFeedback(`Saved row for ${peel.label}.`);
    playSfx('ding-sparkle');
  };

  const handleReset = () => {
    if (isDemo) return;
    setActivePeel('dicot-lower');
    setInspected(['dicot-lower']);
    setMarkedByPeel({
      'dicot-lower': [],
      'dicot-upper': [],
      'monocot-lower': [],
      'monocot-upper': [],
    });
    setForms({
      'dicot-lower': EMPTY_PEEL_FORM,
      'dicot-upper': EMPTY_PEEL_FORM,
      'monocot-lower': EMPTY_PEEL_FORM,
      'monocot-upper': EMPTY_PEEL_FORM,
    });
    setFeedback(null);
    setVivaSelected(null);
    setSubmitted(false);
    setReadiness([]);
    onActionEvent('reset');
  };

  const handleSubmit = () => {
    if (isDemo || submitted) return;
    const entries = PEEL_ORDER.map((id) => ({
      peelId: id,
      areaMm2: parseFiniteNumber(forms[id].area),
      siPct: parseFiniteNumber(forms[id].si),
    }));
    const result = gradeStomataAttempt({
      dataset,
      inspectedPeels: inspected,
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

  const currentCoachStep = STOMATA_COACH_STEPS[coach.state.stepIndex] ?? STOMATA_COACH_STEPS[0];

  return (
    <div className="flex flex-col gap-4" data-botany-bench="stomata">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-4 py-3 shadow-[0_4px_0_var(--shadow-ink)]">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
            Epidermal Peel Microscopy &amp; Stomatal Index
          </p>
          <p className="font-display text-lg font-bold text-ink">
            Calibrated field radius r = <span className="font-mono">{dataset.fieldRadiusMm.toFixed(2)} mm</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">
            Step {isDemo ? clampedDemo + 1 : coach.state.stepIndex + 1} /{' '}
            {isDemo ? STOMATA_DEMO_FRAMES.length : STOMATA_COACH_STEPS.length}
          </Badge>
          {!isDemo && (
            <Button variant="secondary" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset peels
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
              <Button variant="secondary" size="sm" onClick={coach.next} disabled={coach.state.stepIndex >= STOMATA_COACH_STEPS.length - 1} aria-label="Next guide step">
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

      {/* Peel selector tabs */}
      <div id="sto-peel-tabs" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {PEEL_ORDER.map((id) => {
          const active = currentPeelId === id;
          const seen = inspected.includes(id);
          return (
            <button
              key={id}
              type="button"
              disabled={isDemo || submitted}
              onClick={() => selectPeel(id)}
              className={`min-h-11 rounded-xl border-[2.5px] border-ink px-3 py-2 text-left text-xs font-bold ${
                active
                  ? 'bg-[#FFD83B] text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]'
                  : 'bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)]'
              }`}
              aria-pressed={active}
            >
              {seen ? '✓ ' : ''}
              {dataset.peels[id].label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <PeelEyepieceSvg
            peel={peel}
            markedIndices={isDemo ? [] : marked}
            onToggleStoma={toggleStoma}
            disabled={isDemo || submitted}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-ink bg-elevated px-3 py-2 text-xs font-bold text-ink shadow-[0_3px_0_var(--shadow-ink)]">
            <span>Marked stomata: {marked.length}</span>
            <span>Epidermal cells (E) in field: {peel.epidermalCells}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div
            id="sto-form"
            className="flex flex-col gap-3 rounded-2xl border-[3px] border-ink bg-card p-3 shadow-[0_4px_0_var(--shadow-ink)]"
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-ink-3">
              {peel.label} — Tally &amp; Index
            </p>
            <p className="text-xs font-semibold text-ink-2">
              <span className="font-mono font-bold">Area = πr²</span> ·{' '}
              <span className="font-mono font-bold">SI = [S / (S + E)] × 100</span>
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-xs font-bold text-ink">
                <span>Stomata (S)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={forms[currentPeelId].stomata}
                  disabled={isDemo || submitted}
                  onChange={(e) => updateForm('stomata', e.target.value)}
                  placeholder="count"
                  className="min-h-11 rounded-lg border-[2px] border-ink bg-elevated px-2.5 font-mono text-sm font-bold text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-xs font-bold text-ink">
                <span>Epidermal cells (E)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={forms[currentPeelId].epidermal}
                  disabled={isDemo || submitted}
                  onChange={(e) => updateForm('epidermal', e.target.value)}
                  placeholder="count"
                  className="min-h-11 rounded-lg border-[2px] border-ink bg-elevated px-2.5 font-mono text-sm font-bold text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-xs font-bold text-ink">
                <span>Field area (mm²)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={forms[currentPeelId].area}
                  disabled={isDemo || submitted}
                  onChange={(e) => updateForm('area', e.target.value)}
                  placeholder="mm²"
                  className="min-h-11 rounded-lg border-[2px] border-ink bg-elevated px-2.5 font-mono text-sm font-bold text-ink"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-xs font-bold text-ink">
                <span>Stomatal index (%)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={forms[currentPeelId].si}
                  disabled={isDemo || submitted}
                  onChange={(e) => updateForm('si', e.target.value)}
                  placeholder="%"
                  className="min-h-11 rounded-lg border-[2px] border-ink bg-elevated px-2.5 font-mono text-sm font-bold text-ink"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" disabled={isDemo || submitted} onClick={handleSaveRow}>
                Save peel row
              </Button>
              <Badge tone="neutral">{inspected.length}/4 peels seen</Badge>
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
                    name={`sto-viva-${props.labId}`}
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
            <Button id="sto-submit-btn" size="lg" onClick={handleSubmit}>
              Submit Attempt
            </Button>
          )}
        </div>
      </div>

      {submitted && (
        <div className="rounded-2xl border-[3px] border-ink bg-elevated p-4 shadow-[0_4px_0_var(--shadow-ink)]">
          <p className="font-display text-lg font-bold text-ink">
            Peel Reveal — Field Area: <span className="font-mono">{dataset.fieldAreaMm2.toFixed(3)} mm²</span>
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {PEEL_ORDER.map((id) => {
              const p = dataset.peels[id];
              return (
                <li key={id} className="text-xs font-bold text-ink">
                  {p.label}: S=<span className="font-mono">{p.stomata}</span>, E=<span className="font-mono">{p.epidermalCells}</span>, SI=
                  <span className="font-mono">{stomatalIndexFor(p.stomata, p.epidermalCells).toFixed(1)}%</span>
                </li>
              );
            })}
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
