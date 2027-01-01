import { Award, Check, CheckCircle2, CircleAlert, ClipboardCheck } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import { TRIAL_COUNT, type OscillationVivaPrompt } from './engine';
import type { OscillationPreset } from './oscillationPresets';

export interface ReadingFormProps {
  preset: OscillationPreset;
  examMode: boolean;
  disabled?: boolean;
  highlightTarget?: string | null;
  /** Guided-only bench zero reference; never rendered in Exam Test. */
  benchZeroText: string;
  zeroChecked: boolean;
  zeroInput: string;
  onZeroInputChange: (next: string) => void;
  onSaveZero: () => void;
  zeroFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  formulaChecks: Readonly<Record<string, boolean | undefined>>;
  onFormulaChecksChange: (next: Record<string, boolean | undefined>) => void;
  arrangementOrder: readonly string[];
  arrangementChoice: string | null;
  onSelectArrangement: (optionId: string) => void;
  arrangementFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  activeTrial: number;
  loggedSlots: ReadonlySet<number>;
  onSelectTrial: (trial: number) => void;
  fieldValues: Readonly<Record<string, string>>;
  onFieldChange: (key: string, next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  /** Guided-only parsed preview pills from the student's own typed cells. */
  previewPills: readonly string[];
  resultValues: Readonly<Record<string, string>>;
  onResultChange: (key: string, next: string) => void;
  /** Examiner badge shown in the results card (spring: g = 9.8 m/s²; pendulum: none). */
  resultBadge?: string;
  vivaPrompt: OscillationVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/** Clean-room mini bench diagrams for the arrangement tap (wrong options are deliberately mis-set). */
function MiniArrangement({ variant }: { variant: string }) {
  const line = {
    fill: 'none',
    stroke: T.ink,
    strokeWidth: 2.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const board = (
    <rect x={2} y={2} width={156} height={86} rx={10} fill={T.cream} stroke={T.ink} strokeWidth={3} />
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

  /* ---------------------------- Spring mini diagrams ---------------------------- */
  if (variant.startsWith('sp-')) {
    const support = (
      <>
        <rect x={26} y={12} width={62} height={7} rx={3} fill={T.metalSand} stroke={T.ink} strokeWidth={2.2} />
      </>
    );
    return (
      <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-16 shrink-0 sm:w-full">
        {board}
        {support}
        {variant === 'sp-correct' ? (
          <>
            {/* Vertical coil, hanger below, metre scale right beside the pointer */}
            <path d="M 57 19 Q 49 24 57 29 Q 65 34 57 39 Q 49 44 57 49 Q 65 54 57 59" {...line} />
            <rect x={47} y={59} width={20} height={5} rx={2} fill={T.metalShade} stroke={T.ink} strokeWidth={2} />
            <rect x={51} y={64} width={12} height={9} rx={2} fill={T.brass} stroke={T.ink} strokeWidth={2} />
            <line x1={57} y1={58} x2={96} y2={58} stroke={T.accentDeep} strokeWidth={3} strokeLinecap="round" />
            <rect x={88} y={22} width={16} height={52} rx={3} fill={T.metalLight} stroke={T.ink} strokeWidth={2.2} />
            {[26, 34, 42, 50, 58, 66].map((y) => (
              <line key={y} x1={88} y1={y} x2={94} y2={y} stroke={T.ink} strokeWidth={1.4} />
            ))}
            {label(80, 14, 'vertical')}
          </>
        ) : null}
        {variant === 'sp-scale-away' ? (
          <>
            {/* Scale planted far from the pointer (wrong) */}
            <path d="M 57 19 Q 49 24 57 29 Q 65 34 57 39 Q 49 44 57 49 Q 65 54 57 59" {...line} />
            <rect x={47} y={59} width={20} height={5} rx={2} fill={T.metalShade} stroke={T.ink} strokeWidth={2} />
            <rect x={51} y={64} width={12} height={9} rx={2} fill={T.brass} stroke={T.ink} strokeWidth={2} />
            <line x1={57} y1={58} x2={70} y2={58} stroke={T.accentDeep} strokeWidth={3} strokeLinecap="round" />
            <rect x={122} y={22} width={16} height={52} rx={3} fill={T.metalLight} stroke={T.ink} strokeWidth={2.2} />
            {[26, 34, 42, 50, 58, 66].map((y) => (
              <line key={y} x1={122} y1={y} x2={128} y2={y} stroke={T.ink} strokeWidth={1.4} />
            ))}
            <line x1={70} y1={58} x2={122} y2={58} stroke={T.alert} strokeWidth={1.8} strokeDasharray="4 4" />
          </>
        ) : null}
        {variant === 'sp-spring-angled' ? (
          <>
            {/* Spring hung slanted from a crooked clamp (wrong) */}
            <path d="M 40 16 Q 48 22 52 28 Q 60 34 64 40 Q 72 46 76 52" {...line} />
            <line x1={76} y1={52} x2={76} y2={60} {...line} />
            <rect x={68} y={60} width={16} height={5} rx={2} fill={T.metalShade} stroke={T.ink} strokeWidth={2} />
            <rect x={70} y={65} width={12} height={9} rx={2} fill={T.brass} stroke={T.ink} strokeWidth={2} />
            <line x1={68} y1={55} x2={56} y2={55} stroke={T.accentDeep} strokeWidth={3} strokeLinecap="round" />
            <rect x={40} y={22} width={16} height={52} rx={3} fill={T.metalLight} stroke={T.ink} strokeWidth={2.2} />
            {label(80, 14, 'slanted')}
          </>
        ) : null}
      </svg>
    );
  }

  /* --------------------------- Pendulum mini diagrams --------------------------- */
  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-16 shrink-0 sm:w-full">
      {board}
      {/* Clamp stand rod + arm */}
      <rect x={38} y={14} width={6} height={62} rx={2} fill={T.metalSand} stroke={T.ink} strokeWidth={2} />
      <rect x={38} y={12} width={34} height={6} rx={2} fill={T.metalChampagne} stroke={T.ink} strokeWidth={2} />
      {variant === 'pd-correct' ? (
        <>
          {/* Thread to the bob centre with a small release angle; scale beside the thread */}
          <line x1={70} y1={18} x2={80} y2={54} {...line} />
          <circle cx={80} cy={54} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
          <line x1={70} y1={18} x2={70} y2={62} stroke={T.ink} strokeWidth={1.4} strokeDasharray="3 3" />
          <path d="M 62 24 A 14 14 0 0 1 78 24" fill="none" stroke={T.palm} strokeWidth={2.6} />
          <line x1={70} y1={18} x2={70} y2={64} stroke={T.accentDeep} strokeWidth={2.4} />
          <rect x={88} y={24} width={14} height={46} rx={3} fill={T.metalLight} stroke={T.ink} strokeWidth={2.2} />
          {[30, 40, 50, 60].map((y) => (
            <line key={y} x1={88} y1={y} x2={94} y2={y} stroke={T.ink} strokeWidth={1.4} />
          ))}
          {label(70, 86, 'centre', 7)}
        </>
      ) : null}
      {variant === 'pd-length-to-top' ? (
        <>
          {/* Scale reading taken at the TOP of the bob (wrong) */}
          <line x1={70} y1={18} x2={70} y2={58} {...line} />
          <circle cx={70} cy={68} r={10} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
          <line x1={70} y1={18} x2={86} y2={58} stroke={T.alert} strokeWidth={2.4} strokeLinecap="round" />
          <rect x={92} y={24} width={14} height={50} rx={3} fill={T.metalLight} stroke={T.ink} strokeWidth={2.2} />
          {label(70, 12, 'top?', 8)}
        </>
      ) : null}
      {variant === 'pd-amplitude-big' ? (
        <>
          {/* Bob drawn pulled far out at ~40 degrees (wrong) */}
          <line x1={70} y1={18} x2={118} y2={62} {...line} />
          <circle cx={118} cy={62} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
          <path d="M 54 34 A 20 20 0 0 1 92 24" fill="none" stroke={T.alert} strokeWidth={2.6} />
          {label(106, 78, '40°', 8)}
        </>
      ) : null}
    </svg>
  );
}

/**
 * Setup, arrangement verify, formula checks, observation logger, results/units, viva and
 * 18-mark submit. Strictly strips guided hints, truth readouts, previews and mistake copy
 * when examMode === true. Labels, units, formulas, arrangements, results and viva all come
 * from the active preset.
 */
export function ReadingForm({
  preset,
  examMode,
  disabled = false,
  highlightTarget = null,
  benchZeroText,
  zeroChecked,
  zeroInput,
  onZeroInputChange,
  onSaveZero,
  zeroFeedback,
  formulaChecks,
  onFormulaChecksChange,
  arrangementOrder,
  arrangementChoice,
  onSelectArrangement,
  arrangementFeedback,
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
  resultBadge,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  const optionCaptions = preset.arrangementOptions.captions;

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Setup & Formula Confirmation (5 + 2 marks) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">
              1. Setup: Zero Check &amp; Arrangement
            </h3>
            <Badge tone="neutral" mono>
              2 marks
            </Badge>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink-2">{preset.zeroInput.label}</span>
            <div
              className={
                'flex flex-wrap items-center gap-2 rounded-btn ' +
                (highlightTarget === 'osc-zero-input' ? HIGHLIGHT : '')
              }
            >
              <input
                id="osc-zero-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={preset.zeroInput.ariaLabel}
                value={zeroInput}
                onChange={(e) => onZeroInputChange(e.target.value)}
                placeholder={examMode ? preset.zeroInput.examPlaceholder : preset.zeroInput.placeholder}
                className="mono-num min-h-11 min-w-0 flex-1 basis-32 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <span className="mono-num inline-flex min-h-11 shrink-0 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink">
                {preset.zeroInput.unit}
              </span>
              <Button
                id="osc-zero-save-btn"
                variant="secondary"
                size="sm"
                sfx={false}
                disabled={disabled}
                onClick={onSaveZero}
                className="min-h-11"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Save Zero Entry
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
              Tap the arrangement that matches this bench
            </span>
            <div
              id="osc-verify-options"
              role="group"
              aria-label="Arrangement options"
              className={
                'grid grid-cols-1 gap-2 rounded-btn sm:grid-cols-3 ' +
                (highlightTarget === 'osc-verify-options' ? HIGHLIGHT : '')
              }
            >
              {arrangementOrder.map((optionId, index) => {
                const selected = arrangementChoice === optionId;
                return (
                  <button
                    key={optionId}
                    type="button"
                    aria-pressed={selected}
                    aria-label={optionCaptions[index] ?? 'Arrangement option'}
                    disabled={disabled}
                    onClick={() => {
                      playSfx('tactile-clack');
                      onSelectArrangement(optionId);
                    }}
                    className={
                      'flex min-h-11 flex-row items-center gap-2 rounded-btn border-2 p-1.5 transition-[transform,box-shadow] duration-100 disabled:cursor-not-allowed disabled:opacity-70 sm:flex-col sm:gap-1 ' +
                      (selected
                        ? 'border-rim bg-mango shadow-[0_3px_0_var(--shadow-ink)]'
                        : 'border-rim bg-card hover:bg-elevated')
                    }
                  >
                    <MiniArrangement variant={optionId} />
                    <span className="micro-label min-w-0 flex-1 break-words text-ink-2 sm:flex-none sm:text-center">
                      {optionCaptions[index] ?? 'Arrangement'}
                    </span>
                  </button>
                );
              })}
            </div>
            {arrangementFeedback ? (
              <p
                role="status"
                aria-live="polite"
                className={
                  'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
                  (arrangementFeedback.tone === 'ok'
                    ? 'bg-palm text-[#1A1412]'
                    : 'bg-accent-soft text-accent-text')
                }
              >
                {arrangementFeedback.tone === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{arrangementFeedback.text}</span>
              </p>
            ) : null}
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
          <div
            id="osc-formula-checks"
            role="group"
            aria-label="Formula and principle checks"
            className="grid gap-1.5"
          >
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

        {/* Trial chips: tap to snap the bench to a fresh setting */}
        <div
          id="osc-trial-chips"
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

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {preset.logFields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1">
              <span className="text-xs font-bold text-ink-2">{field.label}</span>
              <span className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode={field.inputMode}
                  autoComplete="off"
                  aria-label={field.ariaLabel}
                  value={fieldValues[field.key] ?? ''}
                  onChange={(e) => onFieldChange(field.key, e.target.value)}
                  placeholder={examMode ? field.examPlaceholder : field.placeholder}
                  className="mono-num min-h-11 min-w-0 flex-1 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                />
                <span className="mono-num inline-flex min-h-11 shrink-0 items-center rounded-btn border-2 border-rim bg-elevated px-2.5 text-xs font-bold text-ink">
                  {field.unit}
                </span>
              </span>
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
            id="osc-log-btn"
            variant="primary"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className={'min-h-11 ' + (highlightTarget === 'osc-log-btn' ? HIGHLIGHT : '')}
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
        id="osc-results"
        className={
          'grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ' +
          (highlightTarget === 'osc-results' ? HIGHLIGHT : '')
        }
      >
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Results &amp; Units</h3>
            <div className="flex flex-wrap items-center gap-2">
              {resultBadge ? (
                <Badge tone="mango" mono>
                  {resultBadge}
                </Badge>
              ) : null}
              <Badge tone="neutral" mono>
                4 marks
              </Badge>
            </div>
          </div>

          {preset.resultsConfig.map((item, index) => {
            const isLast = index === preset.resultsConfig.length - 1;
            return (
              <div
                key={item.key}
                className={'flex flex-col gap-1 ' + (isLast ? '' : 'border-b border-line pb-2.5')}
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
                  <span className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink">
                    {item.unit}
                  </span>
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
            <fieldset id="osc-viva" className="flex flex-col gap-1.5">
              <legend className="sr-only">{vivaPrompt.question}</legend>
              {vivaPrompt.options.map((option, index) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'osc-viva-' + vivaPrompt.id}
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
            id="osc-submit-btn"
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

export default ReadingForm;
