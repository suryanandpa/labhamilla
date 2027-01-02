/**
 * Lab Table titration record surface (MIT License).
 *
 * Gate card (compat ids kept so the browser probe works unmodified), status strip, setup
 * checklist, stopcock pad, trial panel, normality calculator with quick viva, and the
 * honest practice-readiness checklist. Exam Test strips every hint, expected-value text,
 * readiness row and the near-endpoint cue; placeholders stay unit-neutral.
 */
import { Award, CheckCircle2, CircleAlert, Lock, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  CHEMISTRY_PAPER_TOTAL_MARKS,
  CHEMISTRY_RECORD_BOOK_MARKS,
  INTERNAL_SPLIT_NOTE,
  PIPETTE_VOLUME_ML,
  TITRATION_TABLE_EXAM_PLACEHOLDERS,
  TITRATION_TABLE_GUIDED_PLACEHOLDERS,
  TITRATION_TABLE_STOPS,
  TITRATION_TABLE_SUBMIT_LABEL,
  formatBuretteReading,
  type BenchStage,
  type ConcordanceResult,
  type FlaskState,
  type PreGateChecks,
  type PreGateItemSpec,
  type ReadinessItem,
  type TitrationCalcField,
  type TitrationPreset,
  type TitrationSpec,
  type TitrationTableState,
  type TitrationTableTrialRecord,
  type TitrationVivaPrompt,
} from './titrationTableLab';

/* ------------------------------- Gate card -------------------------------- */

export interface TitrationGateCardProps {
  items: readonly PreGateItemSpec[];
  checks: PreGateChecks;
  onToggle: (key: string, checked: boolean) => void;
  allTicked: boolean;
  complete: boolean;
  /** Exam Test: the stopcock stays locked until the gate is cleared. */
  locked: boolean;
  examMode: boolean;
  timeRemainingSeconds: number;
  feedback: { tone: 'ok' | 'bad'; text: string } | null;
  titrantName: string;
  disabled: boolean;
  collapsed: boolean;
  onStart: () => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

/**
 * 5-minute Principle & Procedure pre-gate (3 verified marks). Keeps the compat ids
 * `#titration-pregate`, `input[name="titration-gate-<key>"]`, `#titration-gate-start` and
 * `[data-pregate-lock]`; the timer is advisory in every mode.
 */
export function TitrationGateCard({
  items,
  checks,
  onToggle,
  allTicked,
  complete,
  locked,
  examMode,
  timeRemainingSeconds,
  feedback,
  titrantName,
  disabled,
  collapsed,
  onStart,
}: TitrationGateCardProps) {
  const expired = timeRemainingSeconds <= 0;
  if (collapsed && complete) {
    return (
      <section
        id="titration-pregate"
        aria-label="Principle and procedure gate"
        className="flex flex-wrap items-center justify-between gap-2 rounded-btn border-2 border-rim bg-card px-3 py-2 shadow-[0_2px_0_var(--shadow-ink)]"
      >
        <span className="font-display text-xs font-bold text-ink">Principle &amp; Procedure Gate</span>
        <p
          role="status"
          data-pregate-lock="unlocked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-palm px-3 py-1.5 text-xs font-bold text-[#1A1412]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Gate cleared — the 3 verified gate marks are banked. Nice one!</span>
        </p>
      </section>
    );
  }

  return (
    <section
      id="titration-pregate"
      aria-labelledby="titration-pregate-heading"
      className="comic-card flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 id="titration-pregate-heading" className="font-display text-lg font-bold text-ink sm:text-xl">
            Principle &amp; Procedure Gate
          </h3>
          <p className="text-xs font-semibold text-ink-2">
            Clear all four checks before running {titrantName} from the burette.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={expired ? 'warn' : 'mango'} mono>
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {expired ? '00:00 advisory' : formatClock(timeRemainingSeconds) + ' advisory'}
          </Badge>
          <Badge tone={complete ? 'ok' : 'neutral'} mono>
            3 verified marks
          </Badge>
        </div>
      </div>

      {locked ? (
        <p
          role="status"
          data-pregate-lock="locked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-accent-soft px-3 py-2 text-xs font-bold text-accent-text"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Burette locked: tick all four checks and press Start Titration to unlock Stream and Drop.</span>
        </p>
      ) : complete ? (
        <p
          role="status"
          data-pregate-lock="unlocked"
          className="flex items-center gap-2 rounded-btn border-2 border-rim bg-palm px-3 py-2 text-xs font-bold text-[#1A1412]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Gate cleared — the 3 verified gate marks are banked. Nice one!</span>
        </p>
      ) : (
        <p className="text-xs font-semibold text-ink-2">
          Tick each confirmation, then press Start Titration. The 5:00 timer is advisory only.
        </p>
      )}

      {expired && !complete ? (
        <p className="text-xs font-semibold text-accent-text">
          Time is up on the advisory timer — no lock-out. Finish the four checks to continue.
        </p>
      ) : null}

      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.key}>
            <label
              className={
                'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-btn border-2 px-3 py-2 text-xs font-semibold text-ink hover:border-rim ' +
                (checks[item.key] ? 'border-rim bg-elevated' : 'border-line bg-card') +
                (disabled ? ' cursor-not-allowed opacity-70' : '')
              }
            >
              <input
                type="checkbox"
                name={'titration-gate-' + item.key}
                checked={Boolean(checks[item.key])}
                disabled={disabled || complete}
                onChange={(event) => onToggle(item.key, event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-bold leading-snug">{item.label}</span>
                {!examMode ? (
                  <span className="text-[11px] font-semibold leading-snug text-ink-2">{item.detail}</span>
                ) : null}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          id="titration-gate-start"
          variant={allTicked && !complete ? 'primary' : 'secondary'}
          size="lg"
          sfx={false}
          disabled={disabled || !allTicked || complete}
          onClick={onStart}
          className="w-full whitespace-normal sm:w-auto"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {complete ? 'Gate Cleared' : 'Start Titration'}
        </Button>
        {!complete ? (
          <span className="text-xs font-semibold text-ink-2">
            {allTicked
              ? 'All four ticked — press Start Titration.'
              : 'Tick all four confirmations to enable Start.'}
          </span>
        ) : null}
      </div>

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={
            'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
            (feedback.tone === 'ok'
              ? 'bg-palm text-[#1A1412]'
              : 'bg-accent-soft text-accent-text')
          }
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </p>
      ) : null}
    </section>
  );
}

/* ------------------------------ Record panel ------------------------------ */

export interface TitrationTablePanelProps {
  preset: TitrationPreset;
  spec: TitrationSpec;
  state: TitrationTableState;
  flaskState: FlaskState;
  stage: BenchStage;
  activeTrials: readonly TitrationTableTrialRecord[];
  concordance: ConcordanceResult;
  examMode: boolean;
  disabled: boolean;
  submitted: boolean;
  nearEndpoint: boolean;
  gateCleared: boolean;
  v1Input: string;
  onV1InputChange: (value: string) => void;
  n2Input: string;
  onN2InputChange: (value: string) => void;
  massInput: string;
  onMassInputChange: (value: string) => void;
  fieldHints: Partial<Record<TitrationCalcField, { ok: boolean; hint: string }>>;
  onCheckField: (field: TitrationCalcField) => void;
  calcOpen: boolean;
  onOpenCalc: () => void;
  vivaPrompt: TitrationVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  readiness: readonly ReadinessItem[];
  onSubmit: () => void;
  highlightSubmit: boolean;
  onDispense: (stepHundredths: number) => void;
  onSwirl: () => void;
  onLogTrial: () => void;
  onDiscard: () => void;
}

const ROW_CLASS =
  'flex min-h-11 cursor-pointer items-start gap-2 whitespace-normal rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold leading-snug text-ink hover:border-rim';
const RADIO_CLASS = 'mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]';

export function TitrationTablePanel(props: TitrationTablePanelProps) {
  const {
    preset,
    spec,
    state,
    flaskState,
    stage,
    activeTrials,
    concordance,
    examMode,
    disabled,
    submitted,
    nearEndpoint,
    gateCleared,
    v1Input,
    onV1InputChange,
    n2Input,
    onN2InputChange,
    massInput,
    onMassInputChange,
    fieldHints,
    onCheckField,
    calcOpen,
    onOpenCalc,
    vivaPrompt,
    vivaSelectedIndex,
    onVivaSelect,
    readiness,
    onSubmit,
    highlightSubmit,
    onDispense,
    onSwirl,
    onLogTrial,
    onDiscard,
  } = props;

  const runStage = stage === 'titrate' || stage === 'calculate';
  const endpointLower = preset.indicator.endpointLabel.toLowerCase();
  const acceptedHundredths =
    concordance.hasTwoConcordant && concordance.meanHundredths !== null
      ? concordance.meanHundredths
      : null;
  const guidedPlaceholders = TITRATION_TABLE_GUIDED_PLACEHOLDERS(preset);
  const placeholderFor = (field: TitrationCalcField): string =>
    examMode ? TITRATION_TABLE_EXAM_PLACEHOLDERS[field] : guidedPlaceholders[field];
  const fields: ReadonlyArray<{
    key: TitrationCalcField;
    id: string;
    label: string;
    value: string;
    onChange: (next: string) => void;
    placeholder: string;
  }> = [
    {
      key: 'v1',
      id: 'lt-v1-input',
      label: 'Mean concordant V1 (mL)',
      value: v1Input,
      onChange: onV1InputChange,
      placeholder: placeholderFor('v1'),
    },
    {
      key: 'n2',
      id: 'lt-n2-input',
      label: preset.ui.calcN2Label,
      value: n2Input,
      onChange: onN2InputChange,
      placeholder: placeholderFor('n2'),
    },
    {
      key: 'mass',
      id: 'lt-mass-input',
      label: preset.ui.calcMassLabel,
      value: massInput,
      onChange: onMassInputChange,
      placeholder: placeholderFor('mass'),
    },
  ];
  const streamVariant: 'secondary' | 'primary' = examMode
    ? 'secondary'
    : nearEndpoint
      ? 'secondary'
      : 'primary';
  const dropVariant: 'secondary' | 'mango' = examMode
    ? 'secondary'
    : nearEndpoint
      ? 'mango'
      : 'secondary';
  const setupItems = [
    { label: 'Burette filled & zeroed', done: state.buretteFilled && state.bubbleRemoved },
    { label: PIPETTE_VOLUME_ML + ' mL ' + preset.ui.sentenceName, done: state.titrandAdded },
    { label: preset.ui.indicatorChecklist, done: state.mediumAdded },
  ];

  return (
    <div id="lt-log-panel" className="flex flex-col gap-4">
      {/* Status strip: examiner standard + pipetted volume (both modes); reading + flask guided only */}
      <div
        id="lt-status-strip"
        aria-label="Bench status"
        className="flex flex-wrap items-center gap-1.5 rounded-btn border-2 border-rim bg-elevated px-3 py-2 shadow-[0_2px_0_var(--shadow-ink)]"
      >
        <Badge tone="accent" mono>
          Examiner standard {preset.titrant.name}: {spec.n1.toFixed(2)} N
        </Badge>
        <Badge tone="neutral" mono>
          {preset.titrand.flaskLabel} V2 = {PIPETTE_VOLUME_ML.toFixed(1)} mL
        </Badge>
        {!examMode ? (
          <>
            <Badge tone="outline" mono>
              Flask: {preset.flaskLabels[flaskState]}
            </Badge>
            <span className="mono-num text-xs font-bold text-ink-2">
              Reading {formatBuretteReading(state.buretteHundredths)} mL ·{' '}
              {preset.titrant.meniscusRead === 'upper' ? 'UPPER' : 'LOWER'} meniscus
            </span>
          </>
        ) : null}
      </div>

      {/* Setup checklist: Setup stage */}
      {stage === 'setup' ? (
        <section
          id="lt-setup-checklist"
          aria-label="Setup checklist"
          className="comic-card-soft flex flex-col gap-2.5 p-4"
        >
          <h3 className="font-display text-base font-bold text-ink">Bench Setup</h3>
          <ul className="flex flex-wrap gap-1.5">
            {setupItems.map((item) => (
              <li
                key={item.label}
                className={
                  'mono-num rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ' +
                  (item.done ? 'border-rim bg-palm text-[#1A1412]' : 'border-line bg-card text-ink-2')
                }
              >
                {item.done ? '✓ ' : '○ '}
                {item.label}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {runStage ? (
        <>
          {/* Stopcock pad */}
          <section
            id="lt-stopcock-pad"
            aria-label="Titration controls"
            className="comic-card-soft flex flex-col gap-2.5 p-4"
          >
            <div className="flex flex-col gap-1">
              <h3 className="font-display text-base font-bold text-ink">
                Stopcock — Run {preset.titrant.name}
              </h3>
              {!examMode ? (
                <p className="text-xs font-semibold leading-snug text-ink-2">
                  {preset.titrant.name} pathukke ozhukku, idaykku swirl — {preset.ui.flashWord} flash
                  vannal drop-ilekku maaru.
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="micro-label w-full sm:w-auto">Stream</span>
              <Button
                id="lt-stopcock-stream-half"
                variant={streamVariant}
                size="md"
                sfx={false}
                disabled={disabled || !gateCleared}
                onClick={() => onDispense(TITRATION_TABLE_STOPS.streamHalf)}
              >
                +0.5 mL
              </Button>
              <Button
                id="lt-stopcock-stream-full"
                variant={streamVariant}
                size="md"
                sfx={false}
                disabled={disabled || !gateCleared}
                onClick={() => onDispense(TITRATION_TABLE_STOPS.streamFull)}
              >
                +1.0 mL
              </Button>
            </div>

            <div className="flex flex-col gap-1.5 border-t-2 border-line pt-2.5">
              {!examMode && nearEndpoint ? (
                <p id="lt-near-endpoint-hint" className="text-xs font-bold text-accent-text">
                  Endpoint is close — swirl and go dropwise.
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <span className="micro-label w-full sm:w-auto">Drop</span>
                <Button
                  id="lt-stopcock-drop-fine"
                  variant={dropVariant}
                  size="md"
                  sfx={false}
                  disabled={disabled || !gateCleared}
                  onClick={() => onDispense(TITRATION_TABLE_STOPS.dropFine)}
                >
                  +0.05 mL
                </Button>
                <Button
                  id="lt-stopcock-drop-standard"
                  variant={dropVariant}
                  size="md"
                  sfx={false}
                  disabled={disabled || !gateCleared}
                  onClick={() => onDispense(TITRATION_TABLE_STOPS.dropStandard)}
                >
                  +0.10 mL
                </Button>
              </div>
            </div>

            <Button
              id="lt-titration-swirl"
              variant="secondary"
              size="md"
              sfx={false}
              disabled={disabled}
              onClick={onSwirl}
              className="w-full whitespace-normal"
            >
              Swirl Flask
            </Button>

            <div className="flex flex-wrap items-center gap-2 border-t-2 border-line pt-2.5">
              <Button
                id="lt-discard-btn"
                variant="outline"
                size="md"
                sfx={false}
                disabled={disabled}
                onClick={onDiscard}
                className="whitespace-normal"
              >
                Discard &amp; Next Trial
              </Button>
            </div>
          </section>

          {/* Trial panel */}
          <section
            id="lt-trial-panel"
            aria-label="Logged trials and concordance"
            className="comic-card-soft flex flex-col gap-2 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-ink">Logged Trials</h3>
              {!examMode ? (
                <Badge tone={concordance.hasTwoConcordant ? 'ok' : 'neutral'} mono>
                  {concordance.concordantHundredths.length} concordant
                  {concordance.outlierHundredths.length > 0
                    ? ' · ' + concordance.outlierHundredths.length + ' outlier'
                    : ''}
                </Badge>
              ) : (
                <Badge tone="neutral" mono>
                  {activeTrials.length} logged
                </Badge>
              )}
            </div>
            {activeTrials.length === 0 ? (
              <p className="text-xs font-semibold text-ink-2">
                {examMode
                  ? 'No trials logged yet. Run the titrant to the endpoint, then press Log Trial.'
                  : 'No trials logged yet. Reach the ' + endpointLower + ' endpoint, then press Log Trial.'}
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {activeTrials.map((entry) => {
                  const isOutlier = concordance.outlierHundredths.includes(entry.deliveredHundredths);
                  return (
                    <li
                      key={entry.trial}
                      className={
                        'mono-num rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ' +
                        (concordance.concordantHundredths.includes(entry.deliveredHundredths)
                          ? 'border-rim bg-card text-ink'
                          : isOutlier && !examMode
                            ? 'border-rim bg-accent-soft text-accent-text'
                            : 'border-line bg-card text-ink')
                      }
                    >
                      Trial {entry.trial}: {formatBuretteReading(entry.initialHundredths)} →{' '}
                      {formatBuretteReading(entry.finalHundredths)} (V1{' '}
                      {(entry.deliveredHundredths / 100).toFixed(2)} mL)
                    </li>
                  );
                })}
              </ul>
            )}
            {!examMode && concordance.hasTwoConcordant && concordance.meanHundredths !== null ? (
              <p className="mono-num text-xs font-bold text-ink">
                Accepted mean V1: {(concordance.meanHundredths / 100).toFixed(2)} mL (largest concordant
                cluster within 0.10 mL; outliers excluded).
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                id="lt-log-btn"
                variant="secondary"
                size="md"
                sfx={false}
                disabled={disabled}
                onClick={onLogTrial}
                className="min-h-11 whitespace-normal text-left"
              >
                Log Trial (IBR / FBR / V1)
              </Button>
            </div>
          </section>

          {/* Calculator + viva + submit */}
          <div id="lt-calc" className="flex flex-col gap-4">
            {!calcOpen ? (
              <section
                aria-label="Result calculator (collapsed)"
                className="comic-card-soft flex flex-wrap items-center justify-between gap-2 p-4"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h3 className="font-display text-base font-bold text-ink">
                    Result Calculator — Normality Only
                  </h3>
                  <p className="text-xs font-semibold text-ink-2">
                    Opens when your trials are concordant. You can open it any time.
                  </p>
                </div>
                <Button
                  id="lt-calc-open"
                  variant="secondary"
                  size="md"
                  sfx={false}
                  aria-expanded={false}
                  onClick={onOpenCalc}
                >
                  Open Calculator
                </Button>
              </section>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div className="comic-card-soft flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-ink">
                      Result Calculator — Normality Only
                    </h3>
                    <Badge tone="neutral" mono>
                      N1V1 = N2V2
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                      Standard {preset.titrant.name}: {spec.n1.toFixed(2)} N
                    </span>
                    <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                      V2 = {spec.v2Ml.toFixed(1)} mL
                    </span>
                    <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                      Eq. wt = {spec.equivalentWeight} g/eq
                    </span>
                  </div>
                  <p className="text-xs font-semibold leading-relaxed text-ink-2">
                    N2 = (N1 x V1) / V2 and mass per litre = N2 x {spec.equivalentWeight} g/L. Use only
                    the mean of concordant trials.
                  </p>
                  {!examMode ? (
                    <p className="mono-num text-xs font-bold text-ink" data-mean-titre="true">
                      {acceptedHundredths !== null
                        ? 'Concordant mean V1: ' +
                          (acceptedHundredths / 100).toFixed(2) +
                          ' mL from ' +
                          concordance.concordantHundredths.length +
                          ' trial(s).'
                        : 'Log at least 2 concordant trials within 0.10 mL to fix the mean V1.'}
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-3">
                    {fields.map((field) => {
                      const hint = fieldHints[field.key];
                      return (
                        <div
                          key={field.key}
                          className="flex flex-col gap-1 border-b border-line pb-2.5 last:border-b-0 last:pb-0"
                        >
                          <label htmlFor={field.id} className="text-xs font-bold text-ink-2">
                            {field.label}
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              id={field.id}
                              name={field.id}
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={field.value}
                              disabled={disabled}
                              onChange={(event) => field.onChange(event.target.value)}
                              placeholder={field.placeholder}
                              className="mono-num min-h-11 min-w-0 flex-1 basis-36 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                            />
                            {!examMode ? (
                              <Button
                                id={'lt-check-' + field.key}
                                variant="secondary"
                                size="sm"
                                sfx={false}
                                disabled={submitted}
                                onClick={() => onCheckField(field.key)}
                                className="min-h-11"
                              >
                                Check
                              </Button>
                            ) : null}
                          </div>
                          {!examMode && hint ? (
                            <p
                              className={
                                'flex items-center gap-1.5 text-xs font-semibold ' +
                                (hint.ok ? 'text-palm-text' : 'text-alert-text')
                              }
                            >
                              {hint.ok ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{hint.hint}</span>
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="comic-card-soft flex flex-col justify-between gap-3 p-4">
                  <div
                    id="lt-viva"
                    data-lt-option-set="true"
                    className="flex flex-col gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-ink">Viva Voce</h3>
                      <Badge tone="neutral" mono>
                        2 verified marks
                      </Badge>
                    </div>
                    <p className="whitespace-normal text-sm font-bold leading-snug text-ink">
                      {vivaPrompt.question}
                    </p>
                    <fieldset className="flex flex-col gap-1.5">
                      <legend className="sr-only">{vivaPrompt.question}</legend>
                      {vivaPrompt.options.map((option, index) => (
                        <label key={option} className={ROW_CLASS}>
                          <input
                            type="radio"
                            name={'lt-viva-' + vivaPrompt.id}
                            checked={vivaSelectedIndex === index}
                            disabled={disabled}
                            onChange={() => onVivaSelect(index)}
                            className={RADIO_CLASS}
                          />
                          <span>{option}</span>
                        </label>
                      ))}
                    </fieldset>
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="text-[11px] font-semibold leading-snug text-ink-2">
                      Record Book: {CHEMISTRY_RECORD_BOOK_MARKS} marks (physical notebook reference,
                      not auto-graded) · Chemistry paper total: {CHEMISTRY_PAPER_TOTAL_MARKS} marks
                    </p>
                    <p className="text-[11px] font-semibold leading-snug text-ink-3">
                      {INTERNAL_SPLIT_NOTE}
                    </p>
                    <Button
                      id="lt-submit-btn"
                      variant={highlightSubmit ? 'mango' : 'primary'}
                      sfx={false}
                      disabled={disabled}
                      onClick={onSubmit}
                      className="w-full whitespace-normal"
                    >
                      <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {submitted ? 'Attempt Submitted' : TITRATION_TABLE_SUBMIT_LABEL}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}

      {/* Practice Readiness Checklist: guided only, hidden after submit and in Exam Test */}
      {!examMode && !submitted ? (
        <div
          id="lt-readiness"
          data-readiness-live="true"
          className="comic-card-soft flex flex-col gap-2.5 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">Practice Readiness Checklist</h3>
            <Badge tone="outline">Practice feedback — not invented marks</Badge>
          </div>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {readiness.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-2"
              >
                <Badge tone={item.passed ? 'ok' : 'bad'}>{item.passed ? 'Pass' : 'To do'}</Badge>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-xs font-bold leading-snug text-ink">{item.label}</span>
                  <span className="text-[11px] font-semibold leading-snug text-ink-2">{item.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
