import { Award, CheckCircle2, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { SaltVivaPrompt } from './engine';
import type {
  RackConclusionMenuSpec,
  RackLabPreset,
  SaltFormulaInputCopy,
} from './saltAnalysisPresets';

export interface AnalysisFormProps {
  preset: RackLabPreset;
  examMode: boolean;
  /** True while the Watch How autoplay owns the bench (all controls disabled). */
  disabled: boolean;
  activeStationId: string;
  /** Sample slots for the active lab (single implicit slot for salt and urine). */
  sampleSlots: readonly { id: string; label: string }[];
  activeSampleId: string;
  onSelectSample: (sampleId: string) => void;
  onSelectStation: (stationId: string) => void;
  /** Unlock state per station id — derived from the student's own recorded rows. */
  stationUnlocked: Readonly<Record<string, boolean>>;
  /** Performed map keyed stationId:sampleId. */
  stationPerformed: Readonly<Record<string, boolean>>;
  /** Logged map keyed station id (any sample). */
  stationLogged: Readonly<Record<string, boolean>>;
  /** Instrument output text for the active station, only when that station is performed. */
  activeOutcome: string | null;
  observationChoice: string | null;
  inferenceChoice: string | null;
  onObservationChange: (value: string) => void;
  onInferenceChange: (value: string) => void;
  onLogStation: () => void;
  canLog: boolean;
  rowAlreadyLogged: boolean;
  logFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  onPerformActiveStation: () => void;
  solutionPrepared: boolean;
  /** Fixed-order neutral conclusion menus (salt's two legacy menus included). */
  conclusionMenus: readonly RackConclusionMenuSpec[];
  conclusionValues: Readonly<Record<string, string | null>>;
  onConclusionChange: (menuId: string, value: string) => void;
  /** Salt-only charge-balanced formula input copy (null for the preset labs). */
  formulaCopy: SaltFormulaInputCopy | null;
  formulaInput: string;
  onFormulaInputChange: (value: string) => void;
  vivaPrompt: SaltVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  vivaBadge: string;
  vivaFootnote: string;
  readiness: readonly { id: string; label: string; passed: boolean; detail: string }[];
  submitted: boolean;
  onSubmit: () => void;
  highlightSubmit: boolean;
}

const ROW_CLASS =
  'flex min-h-11 cursor-pointer items-start gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold leading-snug text-ink hover:border-rim';
const RADIO_CLASS = 'mt-0.5 h-4 w-4 shrink-0 accent-[#E09F1F]';

/**
 * Per-station recording surface, neutral conclusion menus, formula input, quick viva
 * and the honest practice-readiness checklist. Exam Test renders no expected-value text,
 * no readiness checklist and no viva explanation; option menus are constant and unmarked.
 */
export function AnalysisForm({
  preset,
  examMode,
  disabled,
  activeStationId,
  sampleSlots,
  activeSampleId,
  onSelectSample,
  onSelectStation,
  stationUnlocked,
  stationPerformed,
  stationLogged,
  activeOutcome,
  observationChoice,
  inferenceChoice,
  onObservationChange,
  onInferenceChange,
  onLogStation,
  canLog,
  rowAlreadyLogged,
  logFeedback,
  onPerformActiveStation,
  solutionPrepared,
  conclusionMenus,
  conclusionValues,
  onConclusionChange,
  formulaCopy,
  formulaInput,
  onFormulaInputChange,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  vivaBadge,
  vivaFootnote,
  readiness,
  submitted,
  onSubmit,
  highlightSubmit,
}: AnalysisFormProps) {
  const activeStation = preset.stations.find((station) => station.id === activeStationId) ?? preset.stations[0];
  const activeKey = activeStation.id + ':' + activeSampleId;
  const activePerformed = Boolean(stationPerformed[activeKey]);
  const activeLogged = rowAlreadyLogged;
  const activeUnlocked = Boolean(stationUnlocked[activeStation.id]);
  const isSaltPreliminary = activeStation.id === 'ttr-stn-preliminary';
  const radiosDisabled = disabled || submitted || !activePerformed;

  return (
    <div className="flex flex-col gap-4">
      {/* Station selector rail + active station card */}
      <section aria-label="Test stations" className="comic-card-soft flex flex-col gap-3 p-4">
        <div data-ttr-reagent-menu="true" className="flex flex-col gap-1.5">
          <span className="micro-label">Test stations</span>
          <div className="flex flex-wrap gap-1.5">
            {preset.stations.map((station) => {
              const unlocked = Boolean(stationUnlocked[station.id]);
              const logged = Boolean(stationLogged[station.id]);
              const active = station.id === activeStation.id;
              const tabId = station.id.replace('-stn-', '-tab-');
              return (
                <button
                  key={station.id}
                  id={tabId}
                  type="button"
                  data-ttr-station-tab="true"
                  aria-pressed={active}
                  disabled={disabled || !unlocked}
                  onClick={() => onSelectStation(station.id)}
                  className={
                    'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] px-3 py-2 font-display text-xs font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed ' +
                    (active
                      ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                      : unlocked
                        ? 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]'
                        : 'border-line bg-card text-ink-2 opacity-60')
                  }
                >
                  <span>{station.label}</span>
                  {logged ? (
                    <span aria-hidden="true" className="mono-num font-bold">
                      ✓
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t-2 border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">{activeStation.label}</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeLogged ? (
                <Badge tone="ok">Row recorded</Badge>
              ) : activePerformed ? (
                <Badge tone="warn">Test done — record the row</Badge>
              ) : (
                <Badge tone="neutral">Not performed yet</Badge>
              )}
            </div>
          </div>
          <p className="text-xs font-semibold leading-relaxed text-ink-2">{activeStation.hint}</p>

          {sampleSlots.length > 1 ? (
            <div
              data-ttr-sample-set="true"
              data-ttr-seed-independent="true"
              role="group"
              aria-label="Sample for this test"
              className="flex flex-wrap gap-1.5"
            >
              {sampleSlots.map((slot) => {
                const active = slot.id === activeSampleId;
                return (
                  <button
                    key={slot.id}
                    id={slot.id}
                    type="button"
                    data-ttr-sample-chip="true"
                    aria-pressed={active}
                    aria-label={slot.label}
                    disabled={disabled || submitted}
                    onClick={() => onSelectSample(slot.id)}
                    className={
                      'inline-flex min-h-11 items-center rounded-full border-[2.5px] px-3 py-2 font-display text-xs font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed ' +
                      (active
                        ? 'border-rim bg-mango text-[#1A1412] shadow-[0_3px_0_var(--shadow-ink)]'
                        : 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]')
                    }
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          {isSaltPreliminary ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                id="ttr-solution-btn"
                variant="primary"
                size="md"
                sfx={false}
                disabled={disabled || solutionPrepared}
                onClick={onPerformActiveStation}
                className="min-h-11 text-left"
              >
                {solutionPrepared
                  ? preset.ui.solutionReadyLabel
                  : 'Dissolve a little of the given salt in distilled water'}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                id={activeStation.id.replace('-stn-', '-perform-')}
                variant={activePerformed ? 'secondary' : 'primary'}
                size="md"
                sfx={false}
                disabled={disabled || !activeUnlocked || activePerformed}
                onClick={onPerformActiveStation}
                className="min-h-11"
              >
                {activePerformed ? 'Test performed' : 'Perform test'}
              </Button>
            </div>
          )}

          {/* Instrument output: renders ONLY after the station has been performed. */}
          {activePerformed && activeOutcome ? (
            <p
              data-ttr-outcome="true"
              className="rounded-btn border-2 border-rim bg-card px-3 py-2 text-xs font-bold leading-relaxed text-ink"
            >
              <span className="micro-label mr-1.5">Observed</span>
              {activeOutcome}
            </p>
          ) : null}

          {/* Neutral option-set wrapper (constant across seeds) */}
          <div
            id={activeStation.id}
            data-ttr-option-set="true"
            data-ttr-seed-independent="true"
            className="flex flex-col gap-3"
          >
            <fieldset
              data-ttr-observation-menu="true"
              aria-label={'Observation for the ' + activeStation.label + ' test'}
              className="flex flex-col gap-1.5"
            >
              <legend className="text-xs font-bold text-ink-2">Observation menu</legend>
              {activeStation.observationOptions.map((option) => (
                <label key={option} className={ROW_CLASS}>
                  <input
                    type="radio"
                    name={'ttr-obs-' + activeStation.id}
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
              data-ttr-inference-menu="true"
              aria-label={'Inference for the ' + activeStation.label + ' test'}
              className="flex flex-col gap-1.5"
            >
              <legend className="text-xs font-bold text-ink-2">Inference menu</legend>
              {activeStation.inferenceOptions.map((option) => (
                <label key={option} className={ROW_CLASS}>
                  <input
                    type="radio"
                    name={'ttr-inf-' + activeStation.id}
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
                id="ttr-log-btn"
                variant="secondary"
                size="md"
                sfx={false}
                disabled={disabled || submitted || !canLog}
                onClick={onLogStation}
                className="min-h-11"
              >
                {rowAlreadyLogged ? (canLog ? 'Update recorded row' : 'Row recorded') : 'Record this row'}
              </Button>
            </div>
          </div>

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
        </div>
      </section>

      {/* Conclusion: neutral fixed-order menus + salt-only formula input */}
      <section aria-label="Conclusion" className="comic-card-soft flex flex-col gap-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">Conclusion</h3>
          {formulaCopy ? <Badge tone="outline">Formula balances your selected ions</Badge> : null}
        </div>

        {conclusionMenus.map((menu) => (
          <fieldset
            key={menu.id}
            id={menu.id}
            data-ttr-option-set="true"
            data-ttr-seed-independent="true"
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

        {formulaCopy ? (
          <label htmlFor="ttr-conclusion-formula" className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">{formulaCopy.label}</span>
            <input
              id="ttr-conclusion-formula"
              name="ttr-conclusion-formula"
              type="text"
              autoComplete="off"
              aria-label={formulaCopy.ariaLabel}
              value={formulaInput}
              disabled={disabled || submitted}
              onChange={(event) => onFormulaInputChange(event.target.value)}
              placeholder={examMode ? formulaCopy.examPlaceholder : formulaCopy.placeholder}
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
        ) : null}
      </section>

      {/* Quick Viva (seeded neutral MCQ: options unmarked, no explanation pre-submit) + submit */}
      <section className="comic-card-soft flex flex-col gap-3 p-4">
        <div
          id="ttr-viva"
          data-ttr-option-set="true"
          data-ttr-viva-option-set="true"
          className="flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">Quick Viva</h3>
            <Badge tone="neutral" mono>
              {vivaBadge}
            </Badge>
          </div>
          <p className="text-sm font-bold leading-snug text-ink">{vivaPrompt.question}</p>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="sr-only">{vivaPrompt.question}</legend>
            {vivaPrompt.options.map((option, index) => (
              <label key={option} className={ROW_CLASS}>
                <input
                  type="radio"
                  name={'ttr-viva-' + vivaPrompt.id}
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
          <p className="text-[11px] font-semibold leading-snug text-ink-2">{vivaFootnote}</p>
          <Button
            id="ttr-submit-btn"
            variant={highlightSubmit ? 'mango' : 'primary'}
            sfx={false}
            disabled={disabled || submitted}
            onClick={onSubmit}
            className="w-full"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            {submitted ? 'Attempt Submitted' : preset.submitLabel}
          </Button>
        </div>
      </section>

      {/* Practice Readiness Checklist: Guided Practice only, never rendered in Exam Test */}
      {!examMode ? (
        <div
          id="ttr-readiness"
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
