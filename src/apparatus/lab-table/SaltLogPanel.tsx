/**
 * Lab Table record surface (MIT License).
 *
 * After a bench verb resolves to one of the 15 classic stations, this panel offers that
 * station's neutral, seed-independent observation + inference menus (fixed-order unions
 * across the whole 29-pair space), the conclusion menus, the formula input, the quick
 * viva and the honest practice-readiness checklist.
 *
 * Exam Test guard: no readiness checklist, no viva explanation, no expected-value text and
 * no truth markup — option sets are byte-identical across exam seeds.
 */
import { Award, CheckCircle2, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type {
  SaltTableConclusionMenu,
  SaltTableStationMenu,
  SaltTableVivaPrompt,
} from './saltTableLab';

export interface SaltLogPanelProps {
  /** Active station menu, or null when the last beat was not a scheme test. */
  stationMenu: SaltTableStationMenu | null;
  /** Label of the test the student actually performed (catalog-verbatim). */
  testLabel: string | null;
  /** Outcome caption for the beat (rendered only after the student's own action). */
  outcomeCaption: string | null;
  /** No-op/refusal notice; shown as a neutral callout without the Observed label. */
  noticeCaption?: string | null;
  observationChoice: string | null;
  inferenceChoice: string | null;
  onObservationChange: (value: string) => void;
  onInferenceChange: (value: string) => void;
  onLogRow: () => void;
  canLog: boolean;
  rowAlreadyLogged: boolean;
  logFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  conclusionMenus: readonly SaltTableConclusionMenu[];
  conclusionValues: Readonly<Record<string, string | null>>;
  onConclusionChange: (menuId: string, value: string) => void;
  formulaLabel: string;
  formulaAriaLabel: string;
  formulaPlaceholder: string;
  formulaInput: string;
  onFormulaInputChange: (value: string) => void;
  vivaPrompt: SaltTableVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  readiness: readonly { id: string; label: string; passed: boolean; detail: string }[];
  examMode: boolean;
  disabled: boolean;
  submitted: boolean;
  onSubmit: () => void;
  highlightSubmit: boolean;
  submitLabel: string;
}

const ROW_CLASS =
  'flex min-h-11 cursor-pointer items-start gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold leading-snug text-ink hover:border-rim';
const RADIO_CLASS = 'mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]';

export function SaltLogPanel(props: SaltLogPanelProps) {
  const {
    stationMenu,
    testLabel,
    outcomeCaption,
    noticeCaption,
    observationChoice,
    inferenceChoice,
    onObservationChange,
    onInferenceChange,
    onLogRow,
    canLog,
    rowAlreadyLogged,
    logFeedback,
    conclusionMenus,
    conclusionValues,
    onConclusionChange,
    formulaLabel,
    formulaAriaLabel,
    formulaPlaceholder,
    formulaInput,
    onFormulaInputChange,
    vivaPrompt,
    vivaSelectedIndex,
    onVivaSelect,
    readiness,
    examMode,
    disabled,
    submitted,
    onSubmit,
    highlightSubmit,
    submitLabel,
  } = props;

  const radiosDisabled = disabled || submitted || !stationMenu || !outcomeCaption;

  return (
    <div id="lt-log-panel" className="flex flex-col gap-4">
      {/* The row the last bench beat produced */}
      <section aria-label="Record the observation" className="comic-card-soft flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">
            {testLabel ?? 'Bench record'}
          </h3>
          {rowAlreadyLogged ? (
            <Badge tone="ok">Row recorded</Badge>
          ) : stationMenu && outcomeCaption ? (
            <Badge tone="warn">Record the row</Badge>
          ) : (
            <Badge tone="neutral">Perform a test</Badge>
          )}
        </div>

        {noticeCaption ? (
          <p
            role="status"
            aria-live="polite"
            data-lt-bench-notice="true"
            className="flex items-start gap-2 rounded-btn border-2 border-rim bg-subtle px-3 py-2 text-xs font-bold leading-relaxed text-ink"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />
            <span>{noticeCaption}</span>
          </p>
        ) : null}

        {outcomeCaption ? (
          <p
            data-lt-bench-outcome="true"
            className="rounded-btn border-2 border-rim bg-card px-3 py-2 text-xs font-bold leading-relaxed text-ink"
          >
            {stationMenu ? <span className="micro-label mr-1.5">Observed</span> : null}
            {outcomeCaption}
          </p>
        ) : (
          <p className="text-xs font-semibold leading-relaxed text-ink-2">
            Pick a reagent, pour it onto the salt or its solution, then record what you see.
          </p>
        )}

        {stationMenu ? (
          <div
            id="lt-option-set"
            data-lt-option-set="true"
            data-lt-seed-independent="true"
            className="flex flex-col gap-3"
          >
            <fieldset
              aria-label={'Observation for the ' + stationMenu.label + ' test'}
              className="flex flex-col gap-1.5"
              data-lt-option-set="true"
              data-lt-seed-independent="true"
            >
              <legend className="text-xs font-bold text-ink-2">Observation menu</legend>
              {stationMenu.observationOptions.map((option) => (
                <label key={option} className={ROW_CLASS}>
                  <input
                    type="radio"
                    name={'lt-obs-' + stationMenu.id}
                    checked={observationChoice === option}
                    disabled={radiosDisabled}
                    onChange={() => onObservationChange(option)}
                    className={RADIO_CLASS}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>

            <fieldset
              aria-label={'Inference for the ' + stationMenu.label + ' test'}
              className="flex flex-col gap-1.5"
              data-lt-option-set="true"
              data-lt-seed-independent="true"
            >
              <legend className="text-xs font-bold text-ink-2">Inference menu</legend>
              {stationMenu.inferenceOptions.map((option) => (
                <label key={option} className={ROW_CLASS}>
                  <input
                    type="radio"
                    name={'lt-inf-' + stationMenu.id}
                    checked={inferenceChoice === option}
                    disabled={radiosDisabled}
                    onChange={() => onInferenceChange(option)}
                    className={RADIO_CLASS}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                id="lt-log-btn"
                variant="secondary"
                size="md"
                sfx={false}
                disabled={disabled || submitted || !canLog}
                onClick={onLogRow}
                className="min-h-11 whitespace-normal text-left"
              >
                {rowAlreadyLogged ? (canLog ? 'Update recorded row' : 'Row recorded') : 'Record this row'}
              </Button>
              <span className="text-[11px] font-semibold leading-snug text-ink-2">
                Rows land in the workspace Observations table and the printable Record Sheet.
              </span>
            </div>
          </div>
        ) : null}

        {logFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className={
              'flex items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
              (logFeedback.tone === 'ok'
                ? 'bg-palm text-[#1A1412]'
                : 'bg-accent-soft text-accent-text')
            }
          >
            {logFeedback.tone === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{logFeedback.text}</span>
          </p>
        ) : null}
      </section>

      {/* Conclusion: neutral fixed-order menus + the charge-balanced formula input */}
      <section aria-label="Conclusion" className="comic-card-soft flex flex-col gap-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">Conclusion</h3>
          <Badge tone="outline">Formula balances your selected ions</Badge>
        </div>

        {conclusionMenus.map((menu) => (
          <fieldset
            key={menu.id}
            id={menu.id}
            data-lt-option-set="true"
            data-lt-seed-independent="true"
            aria-label={menu.label}
            className="flex flex-col gap-1.5"
          >
            <legend className="text-xs font-bold text-ink-2">{menu.label}</legend>
            {menu.options.map((option) => (
              <label key={option} className={ROW_CLASS}>
                <input
                  type="radio"
                  name={menu.id}
                  checked={conclusionValues[menu.id] === option}
                  disabled={disabled || submitted}
                  onChange={() => onConclusionChange(menu.id, option)}
                  className={RADIO_CLASS}
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        ))}

        <label htmlFor="lt-conclusion-formula" className="flex flex-col gap-1">
          <span className="text-xs font-bold text-ink-2">{formulaLabel}</span>
          <input
            id="lt-conclusion-formula"
            name="lt-conclusion-formula"
            type="text"
            autoComplete="off"
            aria-label={formulaAriaLabel}
            value={formulaInput}
            disabled={disabled || submitted}
            onChange={(event) => onFormulaInputChange(event.target.value)}
            placeholder={formulaPlaceholder}
            className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
          />
        </label>
      </section>

      {/* Quick viva: seeded, options unmarked, explanation only after submit */}
      <section className="comic-card-soft flex flex-col gap-3 p-4">
        <div
          id="lt-viva"
          data-lt-option-set="true"
          className="flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">Quick Viva</h3>
            <Badge tone="neutral" mono>
              2 verified marks
            </Badge>
          </div>
          <p className="text-sm font-bold leading-snug text-ink">{vivaPrompt.question}</p>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="sr-only">{vivaPrompt.question}</legend>
            {vivaPrompt.options.map((option, index) => (
              <label key={option} className={ROW_CLASS}>
                <input
                  type="radio"
                  name={'lt-viva-' + vivaPrompt.id}
                  checked={vivaSelectedIndex === index}
                  disabled={disabled || submitted}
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
            Verified surface: viva voce (2 marks). Qualitative performance is practice readiness only — qualitative sub-marks stay pending official circular verification.
          </p>
          <Button
            id="lt-submit-btn"
            variant={highlightSubmit ? 'mango' : 'primary'}
            sfx={false}
            disabled={disabled || submitted}
            onClick={onSubmit}
            className="w-full whitespace-normal"
          >
            <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
            {submitted ? 'Attempt Submitted' : submitLabel}
          </Button>
        </div>
      </section>

      {/* Practice Readiness Checklist: Guided Practice / Watch How only */}
      {!examMode ? (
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
