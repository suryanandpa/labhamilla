/**
 * Lab Table rate-of-cooling record surface (MIT License).
 *
 * Status strip, setup checklist, formula checks, reading log, cooling-constant calculator
 * with the student's own-points graph, viva, submit block and the honest practice-readiness
 * checklist. Exam Test strips every hint, guided placeholder, practice line, readiness row
 * and the Check button; the student's own cells and the instrument outputs stay visible.
 */
import { Award, CheckCircle2, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GraphPanel } from '@/apparatus/shared/GraphPanel';
import type { GraphPoint } from '@/apparatus/shared/graphMath';
import { PHYSICS_PAPER_MARKS, PHYSICS_RECORD_MARKS } from '@/utils/rubricGrader';
import {
  COOLING_TABLE_EXAM_PLACEHOLDERS,
  COOLING_TABLE_FORMULA_OPTIONS,
  COOLING_TABLE_GUIDED_PLACEHOLDERS,
  COOLING_TABLE_SUBMIT_LABEL,
  coolingCurrentThetaC,
  parseDegreesCInput,
  parseMinutesInput,
  type CheckCoolingKResult,
  type CoolingFormulaChecks,
  type CoolingReadinessItem,
  type CoolingSpec,
  type CoolingTableReadingRecord,
  type CoolingTableState,
  type CoolingVivaPrompt,
} from './coolingTableLab';

const ROW_CLASS =
  'flex min-h-11 cursor-pointer items-start gap-2 whitespace-normal rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold leading-snug text-ink hover:border-rim';
const FORMULA_ROW_CLASS =
  'flex min-h-11 cursor-pointer items-start gap-2 whitespace-normal rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold leading-snug text-ink hover:border-rim';
const RADIO_CLASS = 'mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]';

const GRAPH_ANALYSIS_HINT =
  'The curve falls like an exponential decay; a plot of log(θ − θ₀) against t is a straight line with slope −k.';
const GRAPH_EXAM_CAPTION = 'Points plot straight from your own logged cells.';

export interface CoolingTablePanelProps {
  spec: CoolingSpec;
  state: CoolingTableState;
  examMode: boolean;
  disabled: boolean;
  submitted: boolean;
  activeReadings: readonly CoolingTableReadingRecord[];
  formulaChecks: CoolingFormulaChecks;
  onFormulaToggle: (key: keyof CoolingFormulaChecks, checked: boolean) => void;
  timeInput: string;
  onTimeInputChange: (value: string) => void;
  tempInput: string;
  onTempInputChange: (value: string) => void;
  excessInput: string;
  onExcessInputChange: (value: string) => void;
  onLogReading: () => void;
  typedRows: Readonly<Record<number, { timeRaw: string; tempRaw: string; excessRaw: string }>>;
  kInput: string;
  onKInputChange: (value: string) => void;
  kHint: CheckCoolingKResult | null;
  onCheckK: () => void;
  vivaPrompt: CoolingVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  readiness: readonly CoolingReadinessItem[];
  onSubmit: () => void;
  highlightSubmit: boolean;
}

export function CoolingTablePanel(props: CoolingTablePanelProps) {
  const {
    spec,
    state,
    examMode,
    disabled,
    submitted,
    activeReadings,
    formulaChecks,
    onFormulaToggle,
    timeInput,
    onTimeInputChange,
    tempInput,
    onTempInputChange,
    excessInput,
    onExcessInputChange,
    onLogReading,
    typedRows,
    kInput,
    onKInputChange,
    kHint,
    onCheckK,
    vivaPrompt,
    vivaSelectedIndex,
    onVivaSelect,
    readiness,
    onSubmit,
    highlightSubmit,
  } = props;

  const currentTheta = coolingCurrentThetaC(state, spec);
  const setupItems = [
    { label: 'Surroundings noted (θ₀)', done: state.surroundingsNoted },
    { label: 'Calorimeter filled two-thirds, clock started', done: state.filled },
  ];
  const graphPoints: GraphPoint[] = [];
  for (const record of activeReadings) {
    const typed = typedRows[record.index];
    if (!typed) continue;
    const t = parseMinutesInput(typed.timeRaw);
    const excess = parseDegreesCInput(typed.excessRaw);
    if (t === null || excess === null) continue;
    graphPoints.push({ x: t, y: excess, label: 'R' + record.index });
  }
  const inputClass =
    'mono-num min-h-11 min-w-0 flex-1 basis-36 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink';

  return (
    <div id="lt-log-panel" className="flex flex-col gap-4">
      {/* Status strip: instrument outputs only, shown in both modes */}
      <div
        id="lt-status-strip"
        aria-label="Bench status"
        className="flex flex-wrap items-center gap-1.5 rounded-btn border-2 border-rim bg-elevated px-3 py-2 shadow-[0_2px_0_var(--shadow-ink)]"
      >
        <Badge tone={state.surroundingsNoted ? 'accent' : 'neutral'} mono>
          {state.surroundingsNoted
            ? 'Surroundings θ₀ = ' + spec.theta0C.toFixed(1) + ' °C'
            : 'Surroundings not noted'}
        </Badge>
        {state.filled ? (
          <>
            <Badge tone="neutral" mono>
              Elapsed t = {state.elapsedMin.toFixed(1)} min
            </Badge>
            <Badge tone="outline" mono>
              Thermometer θ = {currentTheta.toFixed(1)} °C
            </Badge>
          </>
        ) : (
          <Badge tone="neutral" mono>
            Clock — not started
          </Badge>
        )}
      </div>

      {/* Setup checklist: both modes */}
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

      {/* Formula & Principle: catalog-verbatim declarations, both modes */}
      <section
        id="lt-formula-checks"
        aria-label="Formula and principle"
        className="comic-card-soft flex flex-col gap-2.5 p-4"
      >
        <h3 className="font-display text-base font-bold text-ink">Formula &amp; Principle</h3>
        <ul className="flex flex-col gap-1.5">
          {COOLING_TABLE_FORMULA_OPTIONS.map((option) => (
            <li key={option.key}>
              <label
                className={
                  FORMULA_ROW_CLASS + (disabled ? ' cursor-not-allowed opacity-70' : '')
                }
              >
                <input
                  type="checkbox"
                  name={'lt-cooling-formula-' + option.key}
                  checked={Boolean(formulaChecks[option.key])}
                  disabled={disabled}
                  onChange={(event) => onFormulaToggle(option.key, event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]"
                />
                <span className="min-w-0 flex-1">{option.label}</span>
                <span className="mono-num shrink-0 rounded-full border-2 border-line bg-elevated px-2 py-0.5 text-[11px] font-bold text-ink-2">
                  {option.marks}m
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {/* Reading log */}
      <section
        id="lt-reading-panel"
        aria-label="Reading log"
        className="comic-card-soft flex flex-col gap-3 p-4"
      >
        <h3 className="font-display text-base font-bold text-ink">Reading Log</h3>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="lt-time-input" className="text-xs font-bold text-ink-2">
              Time t
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="lt-time-input"
                name="lt-time-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={timeInput}
                disabled={disabled}
                onChange={(event) => onTimeInputChange(event.target.value)}
                placeholder={
                  examMode
                    ? COOLING_TABLE_EXAM_PLACEHOLDERS.time
                    : COOLING_TABLE_GUIDED_PLACEHOLDERS.time
                }
                aria-label="Time t in minutes"
                className={inputClass}
              />
              <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink-2">
                min
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lt-temp-input" className="text-xs font-bold text-ink-2">
              Temperature θ
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="lt-temp-input"
                name="lt-temp-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={tempInput}
                disabled={disabled}
                onChange={(event) => onTempInputChange(event.target.value)}
                placeholder={
                  examMode
                    ? COOLING_TABLE_EXAM_PLACEHOLDERS.temp
                    : COOLING_TABLE_GUIDED_PLACEHOLDERS.temp
                }
                aria-label="Temperature theta in degrees Celsius"
                className={inputClass}
              />
              <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink-2">
                °C
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lt-excess-input" className="text-xs font-bold text-ink-2">
              Excess temperature (θ − θ₀)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="lt-excess-input"
                name="lt-excess-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={excessInput}
                disabled={disabled}
                onChange={(event) => onExcessInputChange(event.target.value)}
                placeholder={
                  examMode
                    ? COOLING_TABLE_EXAM_PLACEHOLDERS.excess
                    : COOLING_TABLE_GUIDED_PLACEHOLDERS.excess
                }
                aria-label="Excess temperature theta minus theta0 in degrees Celsius"
                className={inputClass}
              />
              <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink-2">
                °C
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            id="lt-log-btn"
            variant="primary"
            size="md"
            sfx={false}
            disabled={disabled}
            onClick={onLogReading}
            className="min-h-11 whitespace-normal text-left"
          >
            Log Reading
          </Button>
        </div>
        <ul id="lt-logged-readings" className="flex flex-wrap gap-1.5">
          {activeReadings.length === 0 ? (
            <li className="text-xs font-semibold text-ink-2">
              {examMode
                ? 'No readings logged yet.'
                : 'No readings logged yet. Fill the calorimeter, then tap Log Reading at each minute.'}
            </li>
          ) : (
            activeReadings.map((record) => {
              const typed = typedRows[record.index];
              return (
                <li
                  key={record.index}
                  className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
                >
                  Reading {record.index}: t {typed?.timeRaw ?? ''} min · θ {typed?.tempRaw ?? ''} °C ·
                  excess {typed?.excessRaw ?? ''} °C
                </li>
              );
            })
          )}
        </ul>
      </section>

      {/* Calculator + own-points graph */}
      <section
        id="lt-calc"
        aria-label="Result calculator"
        className="comic-card-soft flex flex-col gap-3 p-4"
      >
        <h3 className="font-display text-base font-bold text-ink">Result — Cooling Constant k</h3>
        <p className="text-xs font-semibold leading-relaxed text-ink-2">
          Plot log₁₀(θ − θ₀) against t (min): the straight line's slope is −k, so k = −slope.
        </p>
        {!examMode ? (
          <p id="lt-k-practice-hint" className="mono-num text-xs font-bold leading-relaxed text-ink">
            Practice: log₁₀ 55.0 = 1.74, log₁₀ 38.9 = 1.59 → slope = (1.59 − 1.74) / 5 = −0.030 → k
            = 0.030 min⁻¹.
          </p>
        ) : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="lt-k-input" className="text-xs font-bold text-ink-2">
            Cooling constant k from the log-plot slope (min⁻¹)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="lt-k-input"
              name="lt-k-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={kInput}
              disabled={disabled}
              onChange={(event) => onKInputChange(event.target.value)}
              placeholder={
                examMode
                  ? COOLING_TABLE_EXAM_PLACEHOLDERS.k
                  : COOLING_TABLE_GUIDED_PLACEHOLDERS.k
              }
              aria-label="Cooling constant k from the log-plot slope in per minute"
              className={inputClass}
            />
            <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink-2">
              min⁻¹
            </span>
            {!examMode ? (
              <Button
                id="lt-check-k"
                variant="secondary"
                size="sm"
                sfx={false}
                disabled={submitted}
                onClick={onCheckK}
                className="min-h-11"
              >
                Check
              </Button>
            ) : null}
          </div>
          {!examMode && kHint ? (
            <p
              id="lt-check-k-hint"
              role="status"
              className={
                'flex items-center gap-1.5 text-xs font-semibold ' +
                (kHint.ok ? 'text-palm-text' : 'text-alert-text')
              }
            >
              {kHint.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{kHint.hint}</span>
            </p>
          ) : null}
        </div>
        <div id="lt-rc-graph" className="flex flex-col gap-2">
          <GraphPanel
            points={graphPoints}
            xLabel="Time t (min)"
            yLabel="Excess temperature θ − θ₀ (°C)"
            title="Excess temperature against time"
            showBestFit={false}
            showPointLabels
            ariaLabel="Excess temperature against time graph of your logged readings"
          />
          <p className="text-xs font-semibold leading-relaxed text-ink-2">
            {examMode ? GRAPH_EXAM_CAPTION : GRAPH_ANALYSIS_HINT}
          </p>
        </div>
      </section>

      {/* Viva voce */}
      <section id="lt-viva" data-lt-option-set="true" className="comic-card-soft flex flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">Viva Voce</h3>
          <Badge tone="neutral" mono>
            1 verified mark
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
      </section>

      {/* Submit block */}
      <div className="flex flex-col gap-2">
        <p className="text-[11px] font-semibold leading-snug text-ink-2">
          Record Book: {PHYSICS_RECORD_MARKS} marks (physical notebook reference, not auto-graded) ·
          Physics paper total: {PHYSICS_PAPER_MARKS} marks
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
          {submitted ? 'Attempt Submitted' : COOLING_TABLE_SUBMIT_LABEL}
        </Button>
      </div>

      {/* Practice Readiness Checklist: guided only, hidden after submit and in Exam Test */}
      {!examMode && !submitted ? (
        <div
          id="lt-readiness"
          data-readiness-live="true"
          className="comic-card-soft flex flex-col gap-2.5 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">
              Practice Readiness Checklist
            </h3>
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
                  <span className="text-[11px] font-semibold leading-snug text-ink-2">
                    {item.detail}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
