import { Award, Check, CheckCircle2, CircleAlert, ClipboardCheck } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import { TRIAL_COUNT, type OpticalBenchVivaPrompt } from './engine';
import type { OpticalBenchPreset } from './opticalBenchPresets';

export interface ReadingFormFeedback {
  tone: 'ok' | 'bad';
  text: string;
}

export interface ReadingFormProps {
  preset: OpticalBenchPreset;
  examMode: boolean;
  disabled?: boolean;
  highlightTarget?: string | null;
  /** Guided-only bench index readout; never rendered in Exam Test. */
  benchIndexText: string;
  indexChecked: boolean;
  indexInput: string;
  onIndexInputChange: (next: string) => void;
  onSaveIndex: () => void;
  indexFeedback: ReadingFormFeedback | null;
  formulaChecks: Readonly<Record<string, boolean | undefined>>;
  onFormulaChecksChange: (next: Record<string, boolean | undefined>) => void;
  optionOrder: readonly string[];
  arrangementChoice: string | null;
  onSelectArrangement: (optionId: string) => void;
  arrangementFeedback: ReadingFormFeedback | null;
  activeTrial: number;
  loggedSlots: ReadonlySet<number>;
  onSelectTrial: (trial: number) => void;
  fieldValues: Readonly<Record<string, string>>;
  onFieldChange: (key: string, next: string) => void;
  onLogReading: () => void;
  readingFeedback: ReadingFormFeedback | null;
  /** Guided-only parsed-unit preview pills from the student's own typed cells. */
  previewPills: readonly string[];
  resultValues: Readonly<Record<string, string>>;
  onResultChange: (key: string, next: string) => void;
  /** Optional examiner-supplied badge shown in the results card. */
  resultBadge?: string;
  vivaPrompt: OpticalBenchVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/* -------------------- Clean-room mini arrangement diagrams ------------------ */

function MiniRail() {
  return (
    <line x1={8} y1={74} x2={152} y2={74} stroke={T.ink} strokeWidth={4} strokeLinecap="round" />
  );
}

function MiniNeedle({ x }: { x: number }) {
  return (
    <g>
      <line x1={x} y1={28} x2={x} y2={74} stroke={T.ink} strokeWidth={3} strokeLinecap="round" />
      <circle cx={x} cy={30} r={4} fill={T.accent} stroke={T.ink} strokeWidth={1.8} />
      <rect
        x={x - 6}
        y={66}
        width={12}
        height={8}
        rx={2.5}
        fill={T.accent}
        stroke={T.ink}
        strokeWidth={1.8}
      />
    </g>
  );
}

function MiniLens({ cx, cy = 40, ry = 22 }: { cx: number; cy?: number; ry?: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={6.5} ry={ry} fill={T.glassTint} stroke={T.ink} strokeWidth={2.6} />
      <line x1={cx} y1={cy + ry} x2={cx} y2={74} stroke={T.ink} strokeWidth={2.6} />
    </g>
  );
}

function MiniConcave({ cx, cy = 40, ry = 20 }: { cx: number; cy?: number; ry?: number }) {
  return (
    <g>
      <path
        d={
          'M ' +
          (cx - 7) +
          ' ' +
          (cy - ry) +
          ' L ' +
          (cx + 7) +
          ' ' +
          (cy - ry) +
          ' Q ' +
          (cx - 1) +
          ' ' +
          cy +
          ' ' +
          (cx + 7) +
          ' ' +
          (cy + ry) +
          ' L ' +
          (cx - 7) +
          ' ' +
          (cy + ry) +
          ' Q ' +
          (cx + 1) +
          ' ' +
          cy +
          ' ' +
          (cx - 7) +
          ' ' +
          (cy - ry) +
          ' Z'
        }
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <line x1={cx} y1={cy + ry} x2={cx} y2={74} stroke={T.ink} strokeWidth={2.6} />
    </g>
  );
}

function MiniMirror({ cx, faceLeft }: { cx: number; faceLeft: boolean }) {
  const dir = faceLeft ? -1 : 1;
  return (
    <g>
      <path
        d={
          'M ' +
          cx +
          ' 14 Q ' +
          (cx + dir * 15) +
          ' 40 ' +
          cx +
          ' 66 Q ' +
          (cx + dir * 6) +
          ' 40 ' +
          cx +
          ' 14 Z'
        }
        fill={T.glassTint}
        stroke={T.ink}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <line x1={cx} y1={66} x2={cx} y2={74} stroke={T.ink} strokeWidth={2.6} />
    </g>
  );
}

function MiniFlatPlate({ cx, tilt = 0 }: { cx: number; tilt?: number }) {
  return (
    <g transform={tilt === 0 ? undefined : 'rotate(' + tilt + ' ' + cx + ' 58)'}>
      <rect
        x={cx - 24}
        y={53}
        width={48}
        height={8}
        rx={3}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={2.4}
      />
    </g>
  );
}

function MiniDome({ cx }: { cx: number }) {
  return (
    <path
      d={'M ' + (cx - 15) + ' 34 Q ' + cx + ' 2 ' + (cx + 15) + ' 34 Z'}
      fill={T.mango}
      stroke={T.ink}
      strokeWidth={2.4}
      strokeLinejoin="round"
    />
  );
}

function MiniPrismBoard() {
  return (
    <>
      <rect x={6} y={6} width={148} height={72} rx={8} fill={T.metalLight} stroke={T.ink} strokeWidth={1.6} />
      <polygon
        points="84,16 62,62 106,62"
        fill={T.glassTint}
        stroke={T.ink}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
    </>
  );
}

function MiniPin({ x, y, fill }: { x: number; y: number; fill: string }) {
  return <circle cx={x} cy={y} r={3.4} fill={fill} stroke={T.ink} strokeWidth={1.4} />;
}

/** Deliberately miswired (or correct) mini arrangement glyphs for the verify tap. */
function MiniArrangement({ variant }: { variant: string }) {
  return (
    <svg viewBox="0 0 160 84" aria-hidden="true" className="h-auto w-24 shrink-0 sm:w-full">
      {variant === 'cl-correct' ? (
        <>
          <MiniRail />
          <MiniNeedle x={28} />
          <MiniLens cx={80} />
          <MiniNeedle x={132} />
        </>
      ) : null}
      {variant === 'cl-image-wrong-side' ? (
        <>
          <MiniRail />
          <MiniNeedle x={36} />
          <MiniNeedle x={58} />
          <MiniLens cx={112} />
        </>
      ) : null}
      {variant === 'cl-object-inside-f' ? (
        <>
          <MiniRail />
          <MiniNeedle x={68} />
          <MiniLens cx={86} />
          <MiniNeedle x={136} />
        </>
      ) : null}
      {variant === 'mir-correct' ? (
        <>
          <MiniRail />
          <MiniNeedle x={44} />
          <MiniNeedle x={88} />
          <MiniMirror cx={134} faceLeft />
        </>
      ) : null}
      {variant === 'mir-needle-behind' ? (
        <>
          <MiniRail />
          <MiniNeedle x={44} />
          <MiniMirror cx={108} faceLeft />
          <MiniNeedle x={138} />
        </>
      ) : null}
      {variant === 'mir-mirror-backwards' ? (
        <>
          <MiniRail />
          <MiniNeedle x={44} />
          <MiniNeedle x={86} />
          <MiniMirror cx={130} faceLeft={false} />
        </>
      ) : null}
      {variant === 'ccl-correct' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniLens cx={76} />
          <MiniConcave cx={83} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'ccl-lenses-gap' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniLens cx={62} />
          <MiniConcave cx={102} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'ccl-concave-alone' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniConcave cx={82} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'll-correct' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniLens cx={80} cy={36} ry={16} />
          <path
            d="M 56 52 L 56 38 Q 80 54 104 38 L 104 52 Z"
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          <MiniFlatPlate cx={80} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'll-drop-dome' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniLens cx={80} cy={42} ry={16} />
          <MiniDome cx={80} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'll-mirror-tilted' ? (
        <>
          <MiniRail />
          <MiniNeedle x={26} />
          <MiniLens cx={80} cy={36} ry={16} />
          <path
            d="M 56 52 L 56 38 Q 80 54 104 38 L 104 52 Z"
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          <MiniFlatPlate cx={80} tilt={18} />
          <MiniNeedle x={134} />
        </>
      ) : null}
      {variant === 'pr-correct' ? (
        <>
          <MiniPrismBoard />
          <line x1={16} y1={56} x2={73} y2={39} stroke={T.accentDeep} strokeWidth={2.6} strokeLinecap="round" />
          <MiniPin x={33} y={50.9} fill={T.accent} />
          <MiniPin x={51} y={45.6} fill={T.accent} />
          <line
            x1={87}
            y1={45.9}
            x2={57}
            y2={31.2}
            stroke={T.ink}
            strokeWidth={1.6}
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          <line x1={95} y1={39} x2={142} y2={52} stroke={T.accentDeep} strokeWidth={2.6} strokeLinecap="round" />
          <MiniPin x={112} y={43.7} fill={T.mango} />
          <MiniPin x={128} y={48.1} fill={T.mango} />
        </>
      ) : null}
      {variant === 'pr-pins-same-side' ? (
        <>
          <MiniPrismBoard />
          <line x1={16} y1={56} x2={73} y2={39} stroke={T.accentDeep} strokeWidth={2.6} strokeLinecap="round" />
          <MiniPin x={33} y={50.9} fill={T.accent} />
          <MiniPin x={51} y={45.6} fill={T.accent} />
          <MiniPin x={28} y={66} fill={T.mango} />
          <MiniPin x={46} y={62} fill={T.mango} />
        </>
      ) : null}
      {variant === 'pr-normal-oblique' ? (
        <>
          <MiniPrismBoard />
          <line x1={16} y1={56} x2={73} y2={39} stroke={T.accentDeep} strokeWidth={2.6} strokeLinecap="round" />
          <MiniPin x={33} y={50.9} fill={T.accent} />
          <MiniPin x={51} y={45.6} fill={T.accent} />
          <line
            x1={54}
            y1={45.2}
            x2={94}
            y2={32.2}
            stroke={T.ink}
            strokeWidth={1.8}
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          <line x1={95} y1={39} x2={142} y2={52} stroke={T.accentDeep} strokeWidth={2.6} strokeLinecap="round" />
          <MiniPin x={112} y={43.7} fill={T.mango} />
          <MiniPin x={128} y={48.1} fill={T.mango} />
        </>
      ) : null}
    </svg>
  );
}

function FeedbackPill({
  id,
  feedback,
}: {
  id?: string;
  feedback: ReadingFormFeedback | null;
}) {
  if (!feedback) return null;
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      className={
        'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
        (feedback.tone === 'ok' ? 'bg-palm text-[#1A1412]' : 'bg-accent-soft text-accent-text')
      }
    >
      {feedback.tone === 'ok' ? (
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{feedback.text}</span>
    </p>
  );
}

/**
 * Setup (bench index correction + arrangement verify), formula checkboxes, trial logger,
 * results/unit checker, viva and 18-mark submit. Strictly strips guided hints, truth readouts,
 * previews and mistake copy when examMode === true. Labels, units, formulas, arrangements,
 * results and viva all come from the active preset.
 */
export function ReadingForm({
  preset,
  examMode,
  disabled = false,
  highlightTarget = null,
  benchIndexText,
  indexChecked,
  indexInput,
  onIndexInputChange,
  onSaveIndex,
  indexFeedback,
  formulaChecks,
  onFormulaChecksChange,
  optionOrder,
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
  const logGridClass =
    preset.logFields.length <= 3
      ? 'grid gap-3 sm:grid-cols-3'
      : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4';
  const captions = preset.arrangementOptions.captions;

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Setup & Formula Confirmation (2 + 5 marks) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">
              1. Setup: Bench Index &amp; Arrangement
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
                (highlightTarget === 'ob-index-input' ? HIGHLIGHT : '')
              }
            >
              <input
                id="ob-index-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label={preset.zeroInput.ariaLabel}
                value={indexInput}
                onChange={(e) => onIndexInputChange(e.target.value)}
                placeholder={examMode ? preset.zeroInput.examPlaceholder : preset.zeroInput.placeholder}
                className="mono-num min-h-11 min-w-0 flex-1 basis-32 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <Button
                id="ob-zero-save-btn"
                variant="secondary"
                size="sm"
                sfx={false}
                disabled={disabled}
                onClick={onSaveIndex}
                className="min-h-11"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Save Index Correction
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {indexChecked ? (
                <Badge tone="ok" mono>
                  Index saved
                </Badge>
              ) : null}
              {!examMode ? (
                <span className="mono-num text-xs font-semibold text-ink-2">{benchIndexText}</span>
              ) : null}
            </div>
            <FeedbackPill id="ob-index-feedback" feedback={indexFeedback} />
          </div>

          <div className="flex flex-col gap-2 border-t-2 border-line pt-2.5">
            <span className="text-xs font-bold text-ink-2">
              Tap the arrangement that matches this bench
            </span>
            <div
              id="ob-verify-options"
              role="group"
              aria-label="Arrangement options"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {optionOrder.map((optionId, index) => {
                const selected = arrangementChoice === optionId;
                return (
                  <button
                    key={optionId}
                    type="button"
                    aria-pressed={selected}
                    aria-label={captions[index] ?? 'Arrangement option'}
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
                    <span className="text-xs font-bold min-w-0 flex-1 break-words leading-snug text-ink-2 sm:flex-none sm:text-center">
                      {captions[index] ?? 'Arrangement'}
                    </span>
                  </button>
                );
              })}
            </div>
            <FeedbackPill id="ob-arrangement-feedback" feedback={arrangementFeedback} />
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

        {/* Trial chips: tap to snap the object needle to the chip */}
        <div
          id="ob-trial-chips"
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

        <div className={logGridClass}>
          {preset.logFields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1">
              <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
                <span>{field.label}</span>
                {!field.fixedLabel && field.unit !== '' ? (
                  <span className="mono-num rounded border-2 border-line bg-elevated px-1.5 text-[11px] font-bold text-ink">
                    {field.unit}
                  </span>
                ) : null}
              </span>
              <span className="flex items-stretch gap-1.5">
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
                {field.fixedLabel && field.unit !== '' ? (
                  <span className="mono-num inline-flex min-h-11 shrink-0 items-center rounded-btn border-2 border-rim bg-elevated px-2 text-xs font-bold text-ink">
                    {field.unit}
                  </span>
                ) : null}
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
            id="ob-log-btn"
            variant="primary"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className={'min-h-11 ' + (highlightTarget === 'ob-log-btn' ? HIGHLIGHT : '')}
          >
            Log Reading
          </Button>
        </div>

        <FeedbackPill feedback={readingFeedback} />
      </div>

      {/* Row 3: Results & Units (4 marks) + 1-mark Viva */}
      <div
        id="ob-results"
        className={
          'grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ' +
          (highlightTarget === 'ob-results' ? HIGHLIGHT : '')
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
                      {item.unit === '' ? 'dimensionless' : item.unit}
                    </span>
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
                    name={'ob-viva-' + vivaPrompt.id}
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
