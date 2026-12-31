import { Award, Check, CheckCircle2, CircleAlert, ClipboardCheck } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import { TRIAL_COUNT, type MetreBridgeVivaPrompt } from './engine';
import type { MetreBridgePreset } from './metreBridgePresets';

export interface ReadingFormResultSelect {
  key: string;
  value: string;
  options: readonly { value: string; label: string }[];
  ariaLabel: string;
  onChange: (next: string) => void;
}

export interface ReadingFormProps {
  preset: MetreBridgePreset;
  examMode: boolean;
  disabled?: boolean;
  highlightTarget?: string | null;
  /** Guided-only bench zero readout; never rendered in Exam Test. */
  benchZeroText: string;
  zeroChecked: boolean;
  zeroErrorInput: string;
  onZeroErrorInputChange: (next: string) => void;
  onSaveZeroError: () => void;
  zeroFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  formulaChecks: Readonly<Record<string, boolean | undefined>>;
  onFormulaChecksChange: (next: Record<string, boolean | undefined>) => void;
  optionOrder: readonly string[];
  circuitChoice: string | null;
  onSelectCircuit: (optionId: string) => void;
  activeTrial: number;
  loggedSlots: ReadonlySet<number>;
  onSelectTrial: (trial: number) => void;
  fieldValues: Readonly<Record<string, string>>;
  onFieldChange: (key: string, next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  /** Guided-only parsed-unit preview pills from the student's own typed cells. */
  previewPills: readonly string[];
  resultValues: Readonly<Record<string, string>>;
  onResultChange: (key: string, next: string) => void;
  resultSelect?: ReadingFormResultSelect;
  /** Optional examiner-supplied badge shown in the results card. */
  resultBadge?: string;
  vivaPrompt: MetreBridgeVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/** Clean-room mini circuit diagrams for the circuit-verify tap (wrong options are deliberately miswired). */
function MiniCircuit({ variant }: { variant: string }) {
  const line = {
    fill: 'none',
    stroke: T.ink,
    strokeWidth: 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const meter = (cx: number, cy: number, letter: string, r = 10) => (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={T.cream} stroke={T.ink} strokeWidth={2.5} />
      <text
        x={cx}
        y={cy + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize={r >= 10 ? '11' : '9'}
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {letter}
      </text>
    </g>
  );
  const board = (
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
  );
  const label = (x: number, y: number, text: string, size = 8) => (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fill={T.ink}
      fontSize={size}
      fontWeight="700"
      style={{ fontFamily: T.displayFont }}
    >
      {text}
    </text>
  );

  /* --------------------------- Bridge mini diagrams --------------------------- */
  if (variant.startsWith('bridge-')) {
    const correctGaps = (
      <>
        <rect
          x={42}
          y={17}
          width={28}
          height={10}
          rx={4}
          fill={T.coralDeep}
          stroke={T.ink}
          strokeWidth={2.4}
        />
        <rect
          x={75}
          y={17}
          width={10}
          height={10}
          rx={2}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={2.4}
        />
        <rect
          x={90}
          y={17}
          width={28}
          height={10}
          rx={4}
          fill={T.mango}
          stroke={T.ink}
          strokeWidth={2.4}
        />
      </>
    );
    return (
      <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-full">
        {board}
        {/* top gap rail + outer loop + bottom wire */}
        <path d="M 24 64 L 24 22 L 136 22 L 136 64" {...line} />
        <path d="M 24 64 L 136 64" {...line} />
        <rect
          x={17}
          y={34}
          width={14}
          height={18}
          rx={3}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={2.4}
        />

        {variant === 'bridge-correct' ? (
          <>
            {correctGaps}
            {label(56, 12, 'R')}
            {label(104, 12, 'S')}
            {meter(80, 46, 'G', 9)}
            <path d="M 80 27 L 80 37" {...line} />
            <path d="M 38 60 L 46 60 L 42 66 Z" fill={T.accentDeep} stroke={T.ink} strokeWidth={2} />
            <path d="M 46 58 L 70 48" {...line} />
          </>
        ) : null}

        {variant === 'bridge-gaps-series' ? (
          <>
            {/* R and S wired in series inside the left gap only */}
            <rect
              x={34}
              y={17}
              width={20}
              height={10}
              rx={4}
              fill={T.coralDeep}
              stroke={T.ink}
              strokeWidth={2.4}
            />
            <rect
              x={58}
              y={17}
              width={20}
              height={10}
              rx={4}
              fill={T.mango}
              stroke={T.ink}
              strokeWidth={2.4}
            />
            {label(44, 12, 'R')}
            {label(68, 12, 'S')}
            {meter(80, 46, 'G', 9)}
            <path d="M 80 27 L 80 37" {...line} />
            <path d="M 38 60 L 46 60 L 42 66 Z" fill={T.accentDeep} stroke={T.ink} strokeWidth={2} />
            <path d="M 46 58 L 70 48" {...line} />
          </>
        ) : null}

        {variant === 'bridge-galv-across' ? (
          <>
            {correctGaps}
            {label(56, 12, 'R')}
            {label(104, 12, 'S')}
            {/* Galvanometer bridged across the whole wire (wrong) */}
            {meter(80, 44, 'G', 10)}
            <path d="M 26 62 L 70 49" {...line} />
            <path d="M 134 62 L 90 49" {...line} />
          </>
        ) : null}
      </svg>
    );
  }

  /* ------------------------ Potentiometer mini diagrams ---------------------- */
  const primaryLoop = (
    <>
      <path d="M 22 68 L 22 22 L 138 22 L 138 68" {...line} />
      <path d="M 22 68 L 138 68" {...line} />
    </>
  );
  const rheostat = (
    <rect
      x={54}
      y={17}
      width={26}
      height={10}
      rx={4}
      fill={T.brassDeep}
      stroke={T.ink}
      strokeWidth={2.4}
    />
  );
  const shuntBranch = (
    <>
      <path d="M 44 48 L 44 58 L 104 58 L 104 40" {...line} />
      <rect
        x={56}
        y={53}
        width={20}
        height={10}
        rx={3}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={2.2}
      />
      <circle cx={90} cy={58} r={3.4} fill={T.accentDeep} stroke={T.ink} strokeWidth={1.8} />
      {label(66, 50, 'R', 7)}
      {label(93, 50, 'K', 7)}
    </>
  );

  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-full">
      {board}
      {primaryLoop}
      {rheostat}
      {label(67, 13, 'Rh', 7)}

      {variant === 'pot-correct' ? (
        <>
          {/* Driver cell in the primary loop */}
          <rect
            x={15}
            y={34}
            width={14}
            height={18}
            rx={3}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(9, 38, 'E', 7)}
          {/* Given cell + galvanometer + jockey in the secondary */}
          <rect
            x={44}
            y={33}
            width={40}
            height={14}
            rx={4}
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(64, 42, 'cell', 7)}
          {shuntBranch}
          <path d="M 44 40 L 26 66" {...line} />
          <path d="M 84 40 L 108 40" {...line} />
          {meter(116, 40, 'G', 8)}
          <path d="M 116 48 L 98 62" {...line} />
          <path d="M 92 64 L 100 64 L 96 70 Z" fill={T.accentDeep} stroke={T.ink} strokeWidth={2} />
        </>
      ) : null}

      {variant === 'pot-given-primary' ? (
        <>
          {/* Wrong: the given cell drives the primary wire */}
          <rect
            x={15}
            y={34}
            width={14}
            height={18}
            rx={3}
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(9, 38, 'ε', 8)}
          <rect
            x={44}
            y={33}
            width={40}
            height={14}
            rx={4}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(64, 42, 'E_d', 7)}
          {shuntBranch}
          <path d="M 44 40 L 26 66" {...line} />
          <path d="M 84 40 L 108 40" {...line} />
          {meter(116, 40, 'G', 8)}
          <path d="M 116 48 L 98 62" {...line} />
          <path d="M 92 64 L 100 64 L 96 70 Z" fill={T.accentDeep} stroke={T.ink} strokeWidth={2} />
        </>
      ) : null}

      {variant === 'pot-galv-primary' ? (
        <>
          {/* Correct cells but the galvanometer sits in the primary circuit (wrong) */}
          <rect
            x={15}
            y={34}
            width={14}
            height={18}
            rx={3}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(9, 38, 'E', 7)}
          {meter(112, 22, 'G', 8)}
          <rect
            x={44}
            y={33}
            width={40}
            height={14}
            rx={4}
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          {label(64, 42, 'cell', 7)}
          {shuntBranch}
          <path d="M 44 40 L 26 66" {...line} />
          <path d="M 84 40 L 98 62" {...line} />
          <path d="M 92 64 L 100 64 L 96 70 Z" fill={T.accentDeep} stroke={T.ink} strokeWidth={2} />
        </>
      ) : null}
    </svg>
  );
}

/**
 * Setup, circuit verification, observation logger, results/unit checker, viva and 18-mark submit.
 * Strictly strips guided hints, truth readouts, previews and mistake copy when examMode === true.
 * Labels, units, formulas, circuit options, results and viva all come from the active preset.
 */
export function ReadingForm({
  preset,
  examMode,
  disabled = false,
  highlightTarget = null,
  benchZeroText,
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
  fieldValues,
  onFieldChange,
  onLogReading,
  readingFeedback,
  previewPills,
  resultValues,
  onResultChange,
  resultSelect,
  resultBadge,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  const logGridClass =
    preset.logFields.length <= 3
      ? 'grid gap-3 sm:grid-cols-3'
      : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4';
  const optionCaptions = preset.circuitOptions.captions;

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
            <span className="text-xs font-bold text-ink-2">{preset.zeroInput.label}</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                aria-label={preset.zeroInput.ariaLabel}
                value={zeroErrorInput}
                onChange={(e) => onZeroErrorInputChange(e.target.value)}
                placeholder={examMode ? preset.zeroInput.examPlaceholder : preset.zeroInput.placeholder}
                className="mono-num min-h-11 min-w-0 flex-1 basis-32 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <Button
                id="mb-zero-save-btn"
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
                <span className="mono-num text-xs font-semibold text-ink-2">{benchZeroText}</span>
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
              id="mb-verify-options"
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
                    aria-label={optionCaptions[index] ?? 'Circuit option'}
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
                      {optionCaptions[index] ?? 'Circuit'}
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
            {preset.formulaOptions.map((item) => (
              <label
                key={item.key}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-btn px-2 py-1 text-xs font-semibold text-ink hover:bg-card"
              >
                <input
                  type="checkbox"
                  checked={formulaChecks[item.key] === true}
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

        {/* Trial chips: tap to move the bench to a fresh position */}
        <div role="group" aria-label="Trial selector" className="flex flex-wrap gap-2">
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

        <div className={logGridClass}>
          {preset.logFields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1">
              <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
                <span>{field.label}</span>
                <span className="mono-num rounded border-2 border-line bg-elevated px-1.5 text-[11px] font-bold text-ink">
                  {field.unit}
                </span>
              </span>
              <input
                type="text"
                inputMode={field.inputMode}
                autoComplete="off"
                aria-label={field.ariaLabel}
                value={fieldValues[field.key] ?? ''}
                onChange={(e) => onFieldChange(field.key, e.target.value)}
                placeholder={examMode ? field.examPlaceholder : field.placeholder}
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
            </label>
          ))}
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
            id="mb-log-btn"
            variant="primary"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className={'min-h-11 ' + (highlightTarget === 'mb-log-btn' ? HIGHLIGHT : '')}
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
        id="mb-results"
        className={
          'grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ' +
          (highlightTarget === 'mb-results' ? HIGHLIGHT : '')
        }
      >
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Results &amp; Units</h3>
            {resultBadge ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mango" mono>
                  {resultBadge}
                </Badge>
                <Badge tone="neutral" mono>
                  4 marks
                </Badge>
              </div>
            ) : (
              <Badge tone="neutral" mono>
                4 marks
              </Badge>
            )}
          </div>

          {preset.resultsConfig.map((item, index) => {
            const isLast = index === preset.resultsConfig.length - 1;
            const select = resultSelect && resultSelect.key === item.key ? resultSelect : null;
            return (
              <div
                key={item.key}
                className={
                  'flex flex-col gap-1 ' + (isLast ? '' : 'border-b border-line pb-2.5')
                }
              >
                <span className="text-xs font-bold text-ink-2">{item.label}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={item.ariaLabel}
                    value={resultValues[item.key] ?? ''}
                    onChange={(e) => onResultChange(item.key, e.target.value)}
                    placeholder={examMode ? item.examPlaceholder : item.placeholder}
                    className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                  />
                  {item.fixedLabel ? (
                    <span className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink">
                      {item.unit}
                    </span>
                  ) : null}
                  {select ? (
                    <select
                      aria-label={select.ariaLabel}
                      value={select.value}
                      disabled={disabled}
                      onChange={(e) => select.onChange(e.target.value)}
                      className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-2.5 text-sm font-bold text-ink"
                    >
                      {select.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
            );
          })}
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
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'mb-viva-' + vivaPrompt.id}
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
            className="min-h-11 w-full"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Submit Attempt &amp; Grade (18 Marks)
          </Button>
        </div>
      </div>
    </div>
  );
}
