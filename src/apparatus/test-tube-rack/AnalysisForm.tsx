import { Award, CheckCircle2, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { SaltReadinessItem, SaltVivaPrompt } from './engine';
import type { SaltAnalysisPreset } from './saltAnalysisPresets';

export interface AnalysisFormProps {
  preset: SaltAnalysisPreset;
  examMode: boolean;
  /** True while the Watch How autoplay owns the bench (all controls disabled). */
  disabled: boolean;
  activeStationId: string;
  onSelectStation: (stationId: string) => void;
  /** Unlock state per station id — derived from the student's own recorded rows. */
  stationUnlocked: Readonly<Record<string, boolean>>;
  stationPerformed: Readonly<Record<string, boolean>>;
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
  conclusionAnion: string | null;
  conclusionCation: string | null;
  onConclusionAnionChange: (value: string) => void;
  onConclusionCationChange: (value: string) => void;
  formulaInput: string;
  onFormulaInputChange: (value: string) => void;
  vivaPrompt: SaltVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  readiness: readonly SaltReadinessItem[];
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
  conclusionAnion,
  conclusionCation,
  onConclusionAnionChange,
  onConclusionCationChange,
  formulaInput,
  onFormulaInputChange,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  readiness,
  submitted,
  onSubmit,
  highlightSubmit,
}: AnalysisFormProps) {
  const activeStation = preset.stations.find((station) => station.id === activeStationId) ?? preset.stations[0];
  const activePerformed = Boolean(stationPerformed[activeStation.id]);
  const activeLogged = Boolean(stationLogged[activeStation.id]);
  const activeUnlocked = Boolean(stationUnlocked[activeStation.id]);
  const isPreliminary = activeStation.id === 'ttr-stn-preliminary';
  const shortId = activeStation.id.replace('ttr-stn-', '');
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
              const tabId = 'ttr-tab-' + station.id.replace('ttr-stn-', '');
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

          {isPreliminary ? (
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
                id={'ttr-perform-' + shortId}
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

      {/* Conclusion: neutral anion/cation menus + charge-balanced formula */}
      <section aria-label="Conclusion" className="comic-card-soft flex flex-col gap-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">Conclusion</h3>
          <Badge tone="outline">Formula balances your selected ions</Badge>
        </div>

        <fieldset
          id="ttr-conclusion-anion"
          data-ttr-option-set="true"
          data-ttr-seed-independent="true"
          aria-label="Anion in the salt"
          className="flex flex-col gap-1.5"
        >
          <legend className="text-xs font-bold text-ink-2">{preset.conclusionAnion.label}</legend>
          {preset.conclusionAnion.options.map((option) => (
            <label key={option} className={ROW_CLASS}>
              <input
                type="radio"
                name="ttr-conclusion-anion"
                checked={conclusionAnion === option}
                disabled={disabled || submitted}
                onChange={() => onConclusionAnionChange(option)}
                className={RADIO_CLASS}
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>

        <fieldset
          id="ttr-conclusion-cation"
          data-ttr-option-set="true"
          data-ttr-seed-independent="true"
          aria-label="Cation in the salt"
          className="flex flex-col gap-1.5"
        >
          <legend className="text-xs font-bold text-ink-2">{preset.conclusionCation.label}</legend>
          {preset.conclusionCation.options.map((option) => (
            <label key={option} className={ROW_CLASS}>
              <input
                type="radio"
                name="ttr-conclusion-cation"
                checked={conclusionCation === option}
                disabled={disabled || submitted}
                onChange={() => onConclusionCationChange(option)}
                className={RADIO_CLASS}
              />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>

        <label htmlFor="ttr-conclusion-formula" className="flex flex-col gap-1">
          <span className="text-xs font-bold text-ink-2">{preset.formulaInput.label}</span>
          <input
            id="ttr-conclusion-formula"
            name="ttr-conclusion-formula"
            type="text"
            autoComplete="off"
            aria-label={preset.formulaInput.ariaLabel}
            value={formulaInput}
            disabled={disabled || submitted}
            onChange={(event) => onFormulaInputChange(event.target.value)}
            placeholder={examMode ? preset.formulaInput.examPlaceholder : preset.formulaInput.placeholder}
            className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
          />
        </label>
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
          <p className="text-[11px] font-semibold leading-snug text-ink-2">
            Verified surface: viva voce (2 marks). Qualitative performance is practice readiness
            only — qualitative sub-marks stay pending official circular verification.
          </p>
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
