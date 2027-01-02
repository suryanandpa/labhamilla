import { Award, CheckCircle2, CircleAlert, ClipboardCheck } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import type { BalanceVivaPrompt } from './engine';
import type { BalanceScaleAnyPreset } from './balanceScalePresets';

export interface ReadingFormProps {
  preset: BalanceScaleAnyPreset;
  examMode: boolean;
  disabled?: boolean;
  highlightTarget?: string | null;
  zeroChecked: boolean;
  zeroInput: string;
  onZeroInputChange: (next: string) => void;
  onSaveZero: () => void;
  /** Force-board setup status: the marked-directions action (no zero entry on that lab). */
  directionsMarked?: boolean;
  setupFeedback: { tone: 'ok' | 'bad' | 'info'; text: string } | null;
  arrangementOrder: readonly string[];
  arrangementChoice: string | null;
  onSelectArrangement: (optionId: string) => void;
  formulaChecks: Readonly<Record<string, boolean | undefined>>;
  onFormulaChecksChange: (next: Record<string, boolean | undefined>) => void;
  activeTrial: number;
  loggedSlots: ReadonlySet<number>;
  fieldValues: Readonly<Record<string, string>>;
  onFieldChange: (key: string, next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad' | 'info'; text: string } | null;
  /** Guided-only parsed preview pills from the student's own typed cells. */
  previewPills: readonly string[];
  resultValues: Readonly<Record<string, string>>;
  onResultChange: (key: string, next: string) => void;
  vivaPrompt: BalanceVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

/** Clean-room mini diagrams for the force-board and moment-bar arrangements. */
function PresetMiniArrangement({ variant }: { variant: string }) {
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
  const pulley = (cx: number, cy: number, key: string) => (
    <g key={key}>
      <line x1={cx} y1={cy} x2={cx} y2={12} {...line} strokeWidth={2} />
      <circle cx={cx} cy={cy} r={6} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
      <circle cx={cx} cy={cy} r={1.8} fill={T.ink} />
    </g>
  );
  const weightBar = (cx: number, y: number, key: string) => (
    <rect
      key={key}
      x={cx - 11}
      y={y}
      width={22}
      height={8}
      rx={3.5}
      fill={T.mango}
      stroke={T.ink}
      strokeWidth={2}
    />
  );
  const bodyGlyph = (cx: number, top: number, key: string) => (
    <g key={key}>
      <rect
        x={cx - 9}
        y={top}
        width={18}
        height={13}
        rx={4}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={2.2}
      />
      <circle cx={cx - 3} cy={top + 5} r={1.4} fill={T.accentDeep} />
    </g>
  );
  const rail = (
    <rect x={10} y={10} width={140} height={7} rx={3} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
  );

  if (variant.startsWith('bs-pl-')) {
    const ring = { x: 80, y: 48 };
    return (
      <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-24 shrink-0 sm:w-full">
        {board}
        {rail}
        {variant === 'bs-pl-arr-single-pulley' ? (
          <>
            {pulley(80, 22, 'pl-one-pulley')}
            <line x1={ring.x} y1={ring.y} x2={80} y2={22} {...line} />
            {weightBar(80, 30, 'pl-one-w1')}
            {weightBar(80, 38, 'pl-one-w2')}
            <circle cx={ring.x} cy={ring.y} r={4} fill={T.metalSand} stroke={T.ink} strokeWidth={2.2} />
            <line x1={ring.x} y1={ring.y + 4} x2={ring.x} y2={64} {...line} />
            {bodyGlyph(ring.x, 64, 'pl-one-body')}
          </>
        ) : null}
        {variant === 'bs-pl-arr-w-on-pulley' ? (
          <>
            {pulley(54, 22, 'pl-wp-left')}
            {pulley(106, 22, 'pl-wp-right')}
            <line x1={ring.x} y1={ring.y} x2={54} y2={22} {...line} />
            <line x1={ring.x} y1={ring.y} x2={106} y2={22} {...line} />
            <line x1={106} y1={22} x2={130} y2={46} {...line} />
            {bodyGlyph(130, 46, 'pl-wp-body')}
            <circle cx={ring.x} cy={ring.y} r={4} fill={T.metalSand} stroke={T.ink} strokeWidth={2.2} />
            <line x1={ring.x} y1={ring.y + 4} x2={ring.x} y2={62} {...line} />
            <line x1={54} y1={22} x2={54} y2={52} {...line} />
            {weightBar(54, 52, 'pl-wp-known')}
          </>
        ) : null}
        {variant === 'bs-pl-arr-correct' ? (
          <>
            {pulley(54, 22, 'pl-ok-left')}
            {pulley(106, 22, 'pl-ok-right')}
            <line x1={ring.x} y1={ring.y} x2={54} y2={22} {...line} />
            <line x1={ring.x} y1={ring.y} x2={106} y2={22} {...line} />
            <line x1={54} y1={22} x2={54} y2={44} {...line} />
            <line x1={106} y1={22} x2={106} y2={44} {...line} />
            {weightBar(54, 44, 'pl-ok-w1')}
            {weightBar(106, 44, 'pl-ok-w2')}
            <circle cx={ring.x} cy={ring.y} r={4.5} fill={T.metalSand} stroke={T.ink} strokeWidth={2.4} />
            <line x1={ring.x} y1={ring.y + 4} x2={ring.x} y2={60} {...line} />
            {bodyGlyph(ring.x, 60, 'pl-ok-body')}
          </>
        ) : null}
      </svg>
    );
  }

  // Moment-bar arrangement mini diagrams.
  const barY = 38;
  const bar = <rect x={16} y={barY} width={128} height={9} rx={4} fill={T.metalLight} stroke={T.ink} strokeWidth={2.4} />;
  const wedge = (cx: number, key: string) => (
    <g key={key}>
      <path
        d={'M ' + (cx - 9) + ' 60 L ' + cx + ' ' + (barY + 11) + ' L ' + (cx + 9) + ' 60 Z'}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <line x1={cx - 14} y1={60} x2={cx + 14} y2={60} {...line} strokeWidth={3} />
    </g>
  );
  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-24 shrink-0 sm:w-full">
      {board}
      {bar}
      {variant === 'bs-mb-arr-edge-at-end' ? (
        <>
          {wedge(34, 'mb-end-wedge')}
          <line x1={20} y1={barY} x2={20} y2={54} {...line} />
          {weightBar(20, 54, 'mb-end-wl')}
          <line x1={108} y1={barY} x2={108} y2={52} {...line} />
          {weightBar(108, 52, 'mb-end-wr1')}
          <line x1={128} y1={barY} x2={128} y2={52} {...line} />
          {weightBar(128, 52, 'mb-end-wr2')}
        </>
      ) : null}
      {variant === 'bs-mb-arr-unknown-right' ? (
        <>
          {wedge(80, 'mb-ur-wedge')}
          <line x1={100} y1={barY} x2={100} y2={52} {...line} />
          {bodyGlyph(100, 52, 'mb-ur-body')}
          <line x1={122} y1={barY} x2={122} y2={52} {...line} />
          {weightBar(122, 52, 'mb-ur-w1')}
          <line x1={140} y1={barY} x2={140} y2={52} {...line} />
          {weightBar(140, 52, 'mb-ur-w2')}
        </>
      ) : null}
      {variant === 'bs-mb-arr-correct' ? (
        <>
          {wedge(80, 'mb-ok-wedge')}
          <line x1={42} y1={barY} x2={42} y2={52} {...line} />
          {bodyGlyph(42, 52, 'mb-ok-body')}
          <line x1={108} y1={barY} x2={108} y2={52} {...line} />
          {weightBar(108, 52, 'mb-ok-w1')}
          <line x1={130} y1={barY} x2={130} y2={52} {...line} />
          {weightBar(130, 52, 'mb-ok-w2')}
        </>
      ) : null}
    </svg>
  );
}

/** Clean-room mini bench diagrams for the arrangement tap (wrong options are deliberately miswired). */
function MiniArrangement({ variant }: { variant: string }) {
  if (variant.startsWith('bs-pl-') || variant.startsWith('bs-mb-')) {
    return <PresetMiniArrangement variant={variant} />;
  }
  const line = {
    fill: 'none',
    stroke: T.ink,
    strokeWidth: 3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  const pan = (cx: number, key: string) => (
    <g key={key}>
      <path
        d={
          'M ' +
          (cx - 14) +
          ' 54 L ' +
          (cx + 14) +
          ' 54 L ' +
          (cx + 9) +
          ' 64 L ' +
          (cx - 9) +
          ' 64 Z'
        }
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <line x1={cx - 11} y1={54} x2={cx - 5} y2={38} {...line} strokeWidth={2.2} />
      <line x1={cx + 11} y1={54} x2={cx + 5} y2={38} {...line} strokeWidth={2.2} />
      <text
        x={cx}
        y={79}
        textAnchor="middle"
        fill={T.ink}
        fontSize="12"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {cx < 80 ? 'L' : 'R'}
      </text>
    </g>
  );

  const weight = (cx: number, y: number, key: string) => (
    <g key={key}>
      <rect
        x={cx - 9}
        y={y}
        width={18}
        height={7}
        rx={3}
        fill={T.mango}
        stroke={T.ink}
        strokeWidth={2}
      />
    </g>
  );

  const solid = (cx: number, key: string) => (
    <g key={key}>
      <rect
        x={cx - 8}
        y={42}
        width={16}
        height={11}
        rx={3.5}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={2.2}
      />
      <circle cx={cx - 3} cy={47} r={1.6} fill={T.accentDeep} />
    </g>
  );

  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" className="h-auto w-24 shrink-0 sm:w-full">
      <rect x={2} y={2} width={156} height={86} rx={10} fill={T.cream} stroke={T.ink} strokeWidth={3} />
      {/* Beam, centre pointer and foot */}
      <line x1={34} y1={38} x2={126} y2={38} {...line} strokeWidth={4.5} />
      <line x1={80} y1={24} x2={80} y2={62} {...line} strokeWidth={3} />
      <circle cx={80} cy={34} r={4.5} fill={T.brass} stroke={T.ink} strokeWidth={2.2} />
      <path d="M 68 66 L 92 66 L 80 74 Z" fill={T.brassDeep} stroke={T.ink} strokeWidth={2.2} />
      {pan(40, 'pan-l')}
      {pan(120, 'pan-r')}

      {variant === 'bs-arr-correct' ? (
        <>
          {solid(40, 'solid-left')}
          {weight(120, 48, 'w1')}
          {weight(120, 42, 'w2')}
        </>
      ) : null}

      {variant === 'bs-arr-body-right' ? (
        <>
          {solid(120, 'solid-right')}
          {weight(40, 48, 'w1')}
          {weight(40, 42, 'w2')}
        </>
      ) : null}

      {variant === 'bs-arr-weights-split' ? (
        <>
          {weight(40, 48, 'wl1')}
          {weight(40, 42, 'wl2')}
          {weight(120, 48, 'wr1')}
          {weight(120, 42, 'wr2')}
        </>
      ) : null}
    </svg>
  );
}

/**
 * Setup (zero + arrangement), formula checks, observation logger, results/unit, viva and 18-mark
 * submit. Strictly strips guided hints, previews and mistake copy when examMode === true.
 * Labels, units, formulas, arrangement options, results and viva all come from the active preset.
 */
export function ReadingForm({
  preset,
  examMode,
  disabled = false,
  highlightTarget = null,
  zeroChecked,
  zeroInput,
  onZeroInputChange,
  onSaveZero,
  directionsMarked = false,
  setupFeedback,
  arrangementOrder,
  arrangementChoice,
  onSelectArrangement,
  formulaChecks,
  onFormulaChecksChange,
  activeTrial,
  loggedSlots,
  fieldValues,
  onFieldChange,
  onLogReading,
  readingFeedback,
  previewPills,
  resultValues,
  onResultChange,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  const optionCaptions = preset.arrangementOptions.captions;
  const zeroSpec = 'zeroInput' in preset ? preset.zeroInput : null;
  const zeroIsMoment = zeroSpec !== null && 'id' in zeroSpec;
  const zeroFieldId = zeroSpec !== null && 'id' in zeroSpec ? zeroSpec.id : 'bs-zero-input';
  const zeroSaveId = zeroFieldId.replace(/-input$/, '-save-btn');
  const setupHeading =
    zeroSpec === null
      ? '1. Setup: Directions & Arrangement'
      : zeroIsMoment
        ? '1. Setup: Balance Point & Arrangement'
        : '1. Setup: Zero & Arrangement';
  const resultsHint =
    'resultsHint' in preset && typeof preset.resultsHint === 'string' ? preset.resultsHint : null;
  const logGridClass =
    preset.logFields.length === 4
      ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-5';

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Setup & Formula Confirmation (2 + 5 marks) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">{setupHeading}</h3>
            <Badge tone="neutral" mono>
              2 marks
            </Badge>
          </div>

          <div className="flex flex-col gap-1.5">
            {zeroSpec !== null ? (
              <>
                <label htmlFor={zeroFieldId} className="text-xs font-bold text-ink-2">
                  {zeroSpec.label}
                </label>
                <div
                  className={
                    'flex flex-wrap items-center gap-2 rounded-btn ' +
                    (highlightTarget === zeroFieldId ? HIGHLIGHT : '')
                  }
                >
                  <input
                    id={zeroFieldId}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={zeroSpec.ariaLabel}
                    value={zeroInput}
                    onChange={(e) => onZeroInputChange(e.target.value)}
                    placeholder={examMode ? zeroSpec.examPlaceholder : zeroSpec.placeholder}
                    className="mono-num min-h-11 min-w-0 flex-1 basis-32 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                  />
                  <Button
                    id={zeroSaveId}
                    variant="secondary"
                    size="sm"
                    sfx={false}
                    disabled={disabled}
                    onClick={onSaveZero}
                    className="min-h-11"
                  >
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                    {zeroIsMoment ? 'Save Balance Point' : 'Save Resting Zero'}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {zeroChecked ? (
                    <Badge tone="ok" mono>
                      {zeroIsMoment ? 'Balance point saved' : 'Zero saved'}
                    </Badge>
                  ) : null}
                  {!examMode ? (
                    <span className="text-xs font-semibold text-ink-2">
                      {zeroIsMoment
                        ? 'Slide the knife-edge until the unloaded scale sits horizontal — note the position in cm.'
                        : 'Release the unloaded beam first — its two turning points give the resting position.'}
                    </span>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-ink-2">
                  Thread directions marked on the paper
                </span>
                <div className="flex flex-wrap items-center gap-2 rounded-btn">
                  {directionsMarked ? (
                    <Badge tone="ok" mono>
                      Directions marked
                    </Badge>
                  ) : (
                    <Badge tone="neutral" mono>
                      Not marked yet
                    </Badge>
                  )}
                  {!examMode ? (
                    <span className="text-xs font-semibold text-ink-2">
                      Steady the ring, then press Mark the directions on the bench.
                    </span>
                  ) : null}
                </div>
              </div>
            )}
            {setupFeedback ? (
              <p
                role="status"
                aria-live="polite"
                className={
                  'flex items-center gap-2 rounded-btn border-2 px-3 py-2 text-xs font-bold ' +
                  (setupFeedback.tone === 'ok'
                    ? 'border-rim bg-palm text-[#1A1412]'
                    : setupFeedback.tone === 'info'
                      ? 'border-line bg-elevated text-ink-2'
                      : 'border-rim bg-accent-soft text-accent-text')
                }
              >
                {setupFeedback.tone === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : setupFeedback.tone === 'bad' ? (
                  <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{setupFeedback.text}</span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t-2 border-line pt-2.5">
            <span className="text-xs font-bold text-ink-2">
              Tap the arrangement that matches this bench
            </span>
            <div
              id="bs-verify-options"
              role="group"
              aria-label="Balance arrangement options"
              className={
                'grid grid-cols-1 gap-2 rounded-btn sm:grid-cols-3 ' +
                (highlightTarget === 'bs-verify-options' ? HIGHLIGHT : '')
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
                    <span className="text-xs font-bold min-w-0 flex-1 break-words leading-snug text-ink-2 sm:flex-none sm:text-center">
                      {optionCaptions[index] ?? 'Arrangement'}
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
          <Badge tone={loggedSlots.size >= 6 ? 'ok' : 'accent'} mono>
            {loggedSlots.size} logged · 6 marks
          </Badge>
        </div>

        <div className={logGridClass}>
          {preset.logFields.map((field) =>
            field.engineFilled ? (
              <div key={field.key} className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-1 text-xs font-bold text-ink-2">
                  <span>{field.label}</span>
                </span>
                <span
                  aria-label={field.ariaLabel}
                  className="mono-num flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
                >
                  {activeTrial}
                </span>
              </div>
            ) : (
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
            ),
          )}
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
            id="bs-log-btn"
            variant="primary"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className={'min-h-11 ' + (highlightTarget === 'bs-log-btn' ? HIGHLIGHT : '')}
          >
            Log Reading
          </Button>
        </div>

        {readingFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className={
              'flex items-center gap-2 rounded-btn border-2 px-3 py-2 text-xs font-bold ' +
              (readingFeedback.tone === 'ok'
                ? 'border-rim bg-palm text-[#1A1412]'
                : readingFeedback.tone === 'info'
                  ? 'border-line bg-elevated text-ink-2'
                  : 'border-rim bg-accent-soft text-accent-text')
            }
          >
            {readingFeedback.tone === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : readingFeedback.tone === 'bad' ? (
              <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{readingFeedback.text}</span>
          </p>
        ) : null}
      </div>

      {/* Row 3: Results & Units (4 marks) + 1-mark Viva */}
      <div
        id="bs-results"
        className={
          'grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ' +
          (highlightTarget === 'bs-results' ? HIGHLIGHT : '')
        }
      >
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Results &amp; Units</h3>
            <Badge tone="neutral" mono>
              4 marks
            </Badge>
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
                      {item.unit}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}

          {!examMode ? (
            <p className="text-xs font-semibold text-ink-2">
              {resultsHint ??
                'Interpolate each trial: M = W₁ + (W₂ − W₁) × R₁ / (R₁ − R₂) and enter the mean.'}
            </p>
          ) : null}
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
            <fieldset id="bs-viva" className="flex flex-col gap-1.5">
              <legend className="sr-only">{vivaPrompt.question}</legend>
              {vivaPrompt.options.map((option, index) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'bs-viva-' + vivaPrompt.id}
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
            id="bs-submit-btn"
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
