import { Award, Check, CheckCircle2, CircleAlert, ClipboardCheck } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import {
  TRIAL_COUNT,
  formatSignedMa,
  parseCurrentA,
  parseReadingInUnit,
  parseVoltageV,
  type CircuitFormulaChecks,
  type CircuitOptionId,
  type CircuitVivaPrompt,
} from './engine';

export interface ReadingFormProps {
  examMode: boolean;
  disabled?: boolean;
  highlightTarget?: string | null;
  /** True seeded ammeter zero error (shown ONLY in Guided Practice; never rendered in Exam Test). */
  trueZeroErrorMa: number;
  zeroChecked: boolean;
  zeroErrorInput: string;
  onZeroErrorInputChange: (next: string) => void;
  onSaveZeroError: () => void;
  zeroFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  formulaChecks: CircuitFormulaChecks;
  onFormulaChecksChange: (next: CircuitFormulaChecks) => void;
  optionOrder: readonly CircuitOptionId[];
  circuitChoice: CircuitOptionId | null;
  onSelectCircuit: (optionId: CircuitOptionId) => void;
  activeTrial: number;
  loggedSlots: ReadonlySet<number>;
  onSelectTrial: (trial: number) => void;
  currentInput: string;
  voltageInput: string;
  resistanceInput: string;
  onCurrentInputChange: (next: string) => void;
  onVoltageInputChange: (next: string) => void;
  onResistanceInputChange: (next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  meanResistanceRaw: string;
  areaRaw: string;
  resistivityRaw: string;
  rhoUnit: 'Ω·m' | 'Ω·cm';
  onMeanResistanceChange: (next: string) => void;
  onAreaChange: (next: string) => void;
  onResistivityChange: (next: string) => void;
  onRhoUnitChange: (next: 'Ω·m' | 'Ω·cm') => void;
  vivaPrompt: CircuitVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

type RhoUnit = 'Ω·m' | 'Ω·cm';

const FORMULA_OPTIONS: ReadonlyArray<{
  key: keyof CircuitFormulaChecks;
  label: string;
  marks: string;
}> = [
  { key: 'ohmsLaw', label: 'V = I R', marks: '1m' },
  { key: 'slopeRule', label: 'R = V / I = slope of the V–I graph', marks: '1m' },
  { key: 'resistivityFormulas', label: 'R = ρL/A and ρ = RA/L = Rπd²/(4L)', marks: '2m' },
  { key: 'meanRule', label: 'Mean R from the per-trial R = V/I column (zero-corrected)', marks: '1m' },
];

const OPTION_CAPTIONS = ['Circuit A', 'Circuit B', 'Circuit C'];

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/** Clean-room mini circuit diagrams for the circuit-verify tap (wrong options are deliberately miswired). */
function MiniCircuit({ variant }: { variant: CircuitOptionId }) {
  const line = {
    fill: 'none',
    stroke: T.ink,
    strokeWidth: 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const meter = (cx: number, cy: number, letter: string) => (
    <g>
      <circle cx={cx} cy={cy} r={10} fill={T.cream} stroke={T.ink} strokeWidth={2.5} />
      <text
        x={cx}
        y={cy + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="11"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {letter}
      </text>
    </g>
  );
  const bridge = (letter: string) => (
    <>
      <path d="M 92 22 L 92 48 L 97 48" {...line} />
      <path d="M 120 22 L 120 48 L 115 48" {...line} />
      {meter(106, 48, letter)}
    </>
  );

  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-full">
      <rect
        x={2}
        y={2}
        width={156}
        height={86}
        rx={10}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={3}
      />
      <path d="M 26 68 L 26 22 L 92 22" {...line} />
      <path d="M 120 22 L 134 22 L 134 68 L 26 68 Z" {...line} />
      {/* Battery */}
      <rect x={19} y={36} width={14} height={18} rx={3} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
      {/* Resistance wire on the top branch */}
      <rect x={92} y={17} width={28} height={10} rx={4} fill={T.coralDeep} stroke={T.ink} strokeWidth={2.5} />

      {variant === 'series-parallel' ? (
        <>
          {meter(66, 68, 'A')}
          {bridge('V')}
        </>
      ) : null}
      {variant === 'voltmeter-series' ? (
        <>
          {meter(134, 46, 'A')}
          {meter(80, 68, 'V')}
        </>
      ) : null}
      {variant === 'ammeter-parallel' ? (
        <>
          {meter(80, 68, 'V')}
          {bridge('A')}
        </>
      ) : null}
    </svg>
  );
}

/**
 * Setup, circuit verification, observation logger, results/unit checker, viva and 18-mark submit.
 * Strictly strips guided hints, truth readouts, previews and mistake copy when examMode === true.
 */
export function ReadingForm({
  examMode,
  disabled = false,
  highlightTarget = null,
  trueZeroErrorMa,
  zeroChecked,
  zeroErrorInput,
  onZeroErrorInputChange,
  onSaveZeroError,
  zeroFeedback,
  formulaChecks,
  onFormulaChecksChange,
  optionOrder,
  circuitChoice,
  onSelectCircuit,
  activeTrial,
  loggedSlots,
  onSelectTrial,
  currentInput,
  voltageInput,
  resistanceInput,
  onCurrentInputChange,
  onVoltageInputChange,
  onResistanceInputChange,
  onLogReading,
  readingFeedback,
  meanResistanceRaw,
  areaRaw,
  resistivityRaw,
  rhoUnit,
  onMeanResistanceChange,
  onAreaChange,
  onResistivityChange,
  onRhoUnitChange,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  // Guided-only parsed-unit previews from the student's own typed cells.
  const previewI = parseCurrentA(currentInput);
  const previewV = parseVoltageV(voltageInput);
  const previewR = parseReadingInUnit(resistanceInput, 'Ω');
  const previewComputedR =
    previewI !== null && previewV !== null && previewI > 0 ? previewV / previewI : null;

  const previewPills: string[] = [];
  if (previewI !== null) previewPills.push('I = ' + Number(previewI.toPrecision(6)) + ' A');
  if (previewV !== null) previewPills.push('V = ' + Number(previewV.toPrecision(6)) + ' V');
  if (previewR !== null) previewPills.push('R = ' + Number(previewR.toPrecision(6)) + ' Ω');
  if (previewComputedR !== null) {
    previewPills.push('V / I = ' + Number(previewComputedR.toPrecision(4)) + ' Ω');
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Setup & Formula Confirmation (5 + 2 marks) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">
              1. Setup: Zero Error &amp; Circuit
            </h3>
            <Badge tone="neutral" mono>
              2 marks
            </Badge>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink-2">Signed ammeter zero error (mA)</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                aria-label="Signed ammeter zero error in milliamperes"
                value={zeroErrorInput}
                onChange={(e) => onZeroErrorInputChange(e.target.value)}
                placeholder={examMode ? 'with sign, in mA' : 'e.g. +3 mA or -2 mA…'}
                className="mono-num min-h-11 min-w-0 flex-1 basis-32 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <Button
                id="circuit-zero-save-btn"
                variant="secondary"
                size="sm"
                sfx={false}
                disabled={disabled}
                onClick={onSaveZeroError}
                className="min-h-11"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Save Zero Error
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {zeroChecked ? (
                <Badge tone="ok" mono>
                  Zero saved
                </Badge>
              ) : null}
              {!examMode ? (
                <span className="mono-num text-xs font-semibold text-ink-2">
                  Bench zero error: {formatSignedMa(trueZeroErrorMa)}
                </span>
              ) : null}
            </div>
            {zeroFeedback ? (
              <p
                role="status"
                aria-live="polite"
                className={
                  'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
                  (zeroFeedback.tone === 'ok'
                    ? 'bg-palm text-[#1A1412]'
                    : 'bg-accent-soft text-accent-text')
                }
              >
                {zeroFeedback.tone === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{zeroFeedback.text}</span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t-2 border-line pt-2.5">
            <span className="text-xs font-bold text-ink-2">
              Tap the circuit that matches this bench
            </span>
            <div
              id="circuit-verify-options"
              role="group"
              aria-label="Circuit diagram options"
              className="grid grid-cols-3 gap-2"
            >
              {optionOrder.map((optionId, index) => {
                const selected = circuitChoice === optionId;
                return (
                  <button
                    key={optionId}
                    type="button"
                    aria-pressed={selected}
                    aria-label={OPTION_CAPTIONS[index] ?? 'Circuit option'}
                    disabled={disabled}
                    onClick={() => {
                      playSfx('tactile-clack');
                      onSelectCircuit(optionId);
                    }}
                    className={
                      'flex min-h-11 flex-col items-center gap-1 rounded-btn border-2 p-1.5 transition-[transform,box-shadow] duration-100 disabled:cursor-not-allowed disabled:opacity-70 ' +
                      (selected
                        ? 'border-rim bg-mango shadow-[0_3px_0_var(--shadow-ink)]'
                        : 'border-rim bg-card hover:bg-elevated')
                    }
                  >
                    <MiniCircuit variant={optionId} />
                    <span className="micro-label text-ink-2">
                      {OPTION_CAPTIONS[index] ?? 'Circuit'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="comic-card-soft flex flex-col gap-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">
              2. Formula &amp; Principle
            </h3>
            <Badge tone="neutral" mono>
              5 marks
            </Badge>
          </div>
          <div className="grid gap-1.5">
            {FORMULA_OPTIONS.map((item) => (
              <label
                key={item.key}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-btn px-2 py-1 text-xs font-semibold text-ink hover:bg-card"
              >
                <input
                  type="checkbox"
                  checked={formulaChecks[item.key]}
                  disabled={disabled}
                  onChange={(e) =>
                    onFormulaChecksChange({ ...formulaChecks, [item.key]: e.target.checked })
                  }
                  className="h-4 w-4 shrink-0 accent-[#F3722C]"
                />
                <span className="mono-num flex-1">{item.label}</span>
                <span className="mono-num text-[11px] font-bold text-ink-3">{item.marks}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Observation Logger (6 marks) */}
      <div className="comic-card-soft flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">3. Log Reading</h3>
          <Badge tone={loggedSlots.size >= TRIAL_COUNT ? 'ok' : 'accent'} mono>
            {loggedSlots.size} logged · 6 marks
          </Badge>
        </div>

        {/* Trial chips: tap to move the rheostat to a fresh position */}
        <div
          role="group"
          aria-label="Trial selector"
          className="flex flex-wrap gap-2"
        >
          {Array.from({ length: TRIAL_COUNT }, (_, index) => index + 1).map((trial) => {
            const active = trial === activeTrial;
            const done = loggedSlots.has(trial);
            return (
              <button
                key={trial}
                type="button"
                aria-pressed={active}
                aria-label={'Trial ' + trial}
                disabled={disabled}
                onClick={() => {
                  playSfx('tactile-clack');
                  onSelectTrial(trial);
                }}
                className={
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] px-3.5 py-2 font-display text-[13px] font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-75 ' +
                  (active
                    ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                    : 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]')
                }
              >
                {done ? (
                  <span
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-rim bg-palm text-[#1A1412]"
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                ) : null}
                <span>Trial {trial}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
              <span>Current I</span>
              <span className="mono-num rounded border-2 border-line bg-elevated px-1.5 text-[11px] font-bold text-ink">
                A
              </span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label="Current I in amperes"
              value={currentInput}
              onChange={(e) => onCurrentInputChange(e.target.value)}
              placeholder={examMode ? 'value with unit' : 'e.g. 0.04 A or 40 mA…'}
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
              <span>Potential difference V</span>
              <span className="mono-num rounded border-2 border-line bg-elevated px-1.5 text-[11px] font-bold text-ink">
                V
              </span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label="Potential difference V in volts"
              value={voltageInput}
              onChange={(e) => onVoltageInputChange(e.target.value)}
              placeholder={examMode ? 'value with unit' : 'e.g. 0.40 V…'}
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
              <span>Resistance R = V / I</span>
              <span className="mono-num rounded border-2 border-line bg-elevated px-1.5 text-[11px] font-bold text-ink">
                Ω
              </span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label="Resistance R = V / I in ohms"
              value={resistanceInput}
              onChange={(e) => onResistanceInputChange(e.target.value)}
              placeholder={examMode ? 'value with unit' : 'e.g. 10 Ω…'}
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
        </div>

        {!examMode ? (
          <div className="flex flex-wrap gap-2">
            {previewPills.length > 0 ? (
              previewPills.map((pill) => (
                <span
                  key={pill}
                  className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink"
                >
                  {pill}
                </span>
              ))
            ) : (
              <span className="text-xs font-semibold text-ink-2">
                Enter each reading with its unit; parsing previews appear here.
              </span>
            )}
          </div>
        ) : (
          <p className="text-xs font-semibold text-ink-2">Enter each reading with its unit.</p>
        )}

        <div>
          <Button
            id="circuit-log-btn"
            variant="primary"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className={'min-h-11 ' + (highlightTarget === 'circuit-log-btn' ? HIGHLIGHT : '')}
          >
            Log Reading
          </Button>
        </div>

        {readingFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className={
              'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
              (readingFeedback.tone === 'ok'
                ? 'bg-palm text-[#1A1412]'
                : 'bg-accent-soft text-accent-text')
            }
          >
            {readingFeedback.tone === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{readingFeedback.text}</span>
          </p>
        ) : null}
      </div>

      {/* Row 3: Results & Units (4 marks) + 1-mark Viva */}
      <div
        id="circuit-results"
        className={
          'grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ' +
          (highlightTarget === 'circuit-results' ? HIGHLIGHT : '')
        }
      >
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Results &amp; Units</h3>
            <Badge tone="neutral" mono>
              4 marks
            </Badge>
          </div>

          <div className="flex flex-col gap-1 border-b border-line pb-2.5">
            <span className="text-xs font-bold text-ink-2">Mean resistance R (Ω)</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Mean resistance R in ohms"
                value={meanResistanceRaw}
                onChange={(e) => onMeanResistanceChange(e.target.value)}
                placeholder={examMode ? 'value with unit' : 'e.g. 10 Ω…'}
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1 border-b border-line pb-2.5">
            <span className="text-xs font-bold text-ink-2">Area of cross-section A = πd²/4</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Area of cross-section in square millimetres"
                value={areaRaw}
                onChange={(e) => onAreaChange(e.target.value)}
                placeholder={examMode ? 'value in mm²' : 'e.g. 0.0908…'}
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <span className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink">
                mm²
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">Resistivity ρ = RA/L</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Resistivity in ohm metre or ohm centimetre"
                value={resistivityRaw}
                onChange={(e) => onResistivityChange(e.target.value)}
                placeholder={examMode ? 'value' : 'e.g. 1.13e-6…'}
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <select
                aria-label="Resistivity unit"
                value={rhoUnit}
                disabled={disabled}
                onChange={(e) => onRhoUnitChange(e.target.value as RhoUnit)}
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-2.5 text-sm font-bold text-ink"
              >
                <option value="Ω·m">Ω·m</option>
                <option value="Ω·cm">Ω·cm</option>
              </select>
            </div>
          </div>
        </div>

        <div className="comic-card-soft flex flex-col justify-between gap-3 p-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-ink">5. Quick Viva</h3>
              <Badge tone="neutral" mono>
                1 mark
              </Badge>
            </div>
            <p className="text-sm font-bold leading-snug text-ink">{vivaPrompt.question}</p>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="sr-only">{vivaPrompt.question}</legend>
              {vivaPrompt.options.map((option, index) => (
                <label
                  key={option}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'circuit-viva-' + vivaPrompt.id}
                    checked={vivaSelectedIndex === index}
                    disabled={disabled}
                    onChange={() => onVivaSelect(index)}
                    className="h-4 w-4 shrink-0 accent-[#F3722C]"
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <Button
            variant={highlightSubmit ? 'mango' : 'primary'}
            disabled={disabled}
            onClick={onSubmitAttempt}
            className="w-full"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Submit Attempt &amp; Grade (18 Marks)
          </Button>
        </div>
      </div>
    </div>
  );
}
