import { useState } from 'react';
import { Award, CheckCircle2, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { checkMeasurement } from '@/utils/unitChecker';
import { playSfx } from '@/utils/sfx';
import {
  CHEMISTRY_PAPER_TOTAL_MARKS,
  CHEMISTRY_RECORD_BOOK_MARKS,
  INTERNAL_SPLIT_NOTE,
  massPerLitreFromNormality,
  normalityFromTitre,
  type ConcordanceResult,
  type ReadinessItem,
  type TitrationSpec,
  type TitrationVivaPrompt,
} from './engine';
import { CHE_01_PRESET, type TitrationPreset } from './titrationPresets';

export interface CalculationFormProps {
  examMode: boolean;
  /** Accepted mean titre from logged concordant trials (hundredths), or null when not yet concordant. */
  concordance: ConcordanceResult;
  spec: TitrationSpec;
  /** Reagent / equivalent mass / label preset (defaults to che-01 oxalic acid). */
  preset?: TitrationPreset;
  v1Input: string;
  onV1InputChange: (next: string) => void;
  n2Input: string;
  onN2InputChange: (next: string) => void;
  massInput: string;
  onMassInputChange: (next: string) => void;
  readiness: readonly ReadinessItem[];
  vivaPrompt: TitrationVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  submitted: boolean;
  onSubmit: () => void;
  highlightSubmit?: boolean;
  /** True on the Calculate stage: the form auto-expands (still manually openable before that). */
  autoOpen?: boolean;
}

type CalcField = 'v1' | 'n2' | 'mass';
type FieldHint = { ok: boolean; hint: string };

const FIELD_INPUT_IDS: Readonly<Record<CalcField, string>> = {
  v1: 'titration-v1-input',
  n2: 'titration-n2-input',
  mass: 'titration-mass-input',
};

/** Exam Test placeholders: neutral unit shapes only, never a worked benchmark example. */
const EXAM_NEUTRAL_PLACEHOLDERS: Readonly<Record<CalcField, string>> = {
  v1: 'mean V1 in mL',
  n2: 'N2 in N',
  mass: 'mass in g/L',
};

/**
 * Normality calculator (N1V1 = N2V2), g/L mass, quick viva and honest practice readiness checklist.
 * Exam Test strips every Check button, expected-value hint and readiness detail until after submission.
 */
export function CalculationForm({
  examMode,
  concordance,
  spec,
  preset = CHE_01_PRESET,
  v1Input,
  onV1InputChange,
  n2Input,
  onN2InputChange,
  massInput,
  onMassInputChange,
  readiness,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  submitted,
  onSubmit,
  highlightSubmit = false,
  autoOpen = false,
}: CalculationFormProps) {
  const [fieldHints, setFieldHints] = useState<Partial<Record<CalcField, FieldHint>>>({});
  const [manualOpen, setManualOpen] = useState(false);
  const open = autoOpen || manualOpen;
  const equivalentWeight = preset.equivalentMass.value;

  const acceptedHundredths =
    concordance.hasTwoConcordant && concordance.meanHundredths !== null
      ? concordance.meanHundredths
      : null;
  // Guided checks only ever run when !examMode; in Exam Test these expectations are never rendered.
  const checkHundredths = acceptedHundredths ?? spec.vTrueHundredths;
  const expectedN2 = normalityFromTitre(spec.n1, checkHundredths, spec.v2Ml);
  const expectedMass = massPerLitreFromNormality(expectedN2, equivalentWeight);

  const handleCheck = (field: CalcField) => {
    if (examMode) return;
    if (acceptedHundredths === null) {
      setFieldHints((prev) => ({
        ...prev,
        [field]: {
          ok: false,
          hint: 'Log 2 concordant trials within 0.10 mL first — then use their mean V1.',
        },
      }));
      playSfx('alla-thud');
      return;
    }

    let ok = false;
    let hint = '';
    if (field === 'v1') {
      const res = checkMeasurement(v1Input, {
        value: checkHundredths / 100,
        unit: 'mL',
        tolerance: 0.011,
      });
      ok = res.ok;
      hint = res.hint;
    } else if (field === 'n2') {
      const res = checkMeasurement(n2Input, {
        value: expectedN2,
        unit: 'N',
        tolerance: 0.0006,
      });
      ok = res.ok;
      // Known unitChecker quirk: UNIT_CATALOG['N'] is labelled force (Newtons). Patch the hint locally.
      hint =
        res.status === 'unit-mismatch'
          ? 'Use Normality unit N (e.g. 0.08 N)'
          : res.hint;
    } else {
      const res = checkMeasurement(massInput, {
        value: expectedMass,
        unit: 'g/L',
        tolerance: 0.011,
      });
      ok = res.ok;
      hint = res.hint;
    }

    setFieldHints((prev) => ({ ...prev, [field]: { ok, hint } }));
    playSfx(ok ? 'ding-sparkle' : 'alla-thud');
  };

  const fields: ReadonlyArray<{
    key: CalcField;
    label: string;
    value: string;
    onChange: (next: string) => void;
    placeholder: string;
  }> = [
    {
      key: 'v1',
      label: 'Mean concordant V1 (mL)',
      value: v1Input,
      onChange: onV1InputChange,
      placeholder: examMode ? EXAM_NEUTRAL_PLACEHOLDERS.v1 : 'e.g. 16.00 mL',
    },
    {
      key: 'n2',
      label: preset.ui.calcN2Label,
      value: n2Input,
      onChange: onN2InputChange,
      placeholder: examMode ? EXAM_NEUTRAL_PLACEHOLDERS.n2 : 'e.g. 0.0800 N',
    },
    {
      key: 'mass',
      label: preset.ui.calcMassLabel,
      value: massInput,
      onChange: onMassInputChange,
      placeholder: examMode ? EXAM_NEUTRAL_PLACEHOLDERS.mass : preset.ui.calcMassPlaceholder,
    },
  ];

  return (
    <div id="titration-calc" className="flex flex-col gap-4">
      {!open ? (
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
            id="titration-calc-open"
            variant="secondary"
            size="md"
            sfx={false}
            aria-expanded={false}
            onClick={() => setManualOpen(true)}
          >
            Open Calculator
          </Button>
        </section>
      ) : (
        <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Normality calculator */}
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
            N2 = (N1 x V1) / V2 and mass per litre = N2 x {equivalentWeight} g/L. Use only the mean of concordant trials.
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
                <div key={field.key} className="flex flex-col gap-1 border-b border-line pb-2.5 last:border-b-0 last:pb-0">
                  <label htmlFor={FIELD_INPUT_IDS[field.key]} className="text-xs font-bold text-ink-2">
                    {field.label}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id={FIELD_INPUT_IDS[field.key]}
                      name={FIELD_INPUT_IDS[field.key]}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      placeholder={field.placeholder}
                      className="mono-num min-h-11 min-w-0 flex-1 basis-36 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                    />
                    {!examMode ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        sfx={false}
                        disabled={submitted}
                        onClick={() => handleCheck(field.key)}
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

        {/* Viva + submit */}
        <div className="comic-card-soft flex flex-col justify-between gap-3 p-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-ink">Viva Voce</h3>
              <Badge tone="neutral" mono>2 verified marks</Badge>
            </div>
            <p className="text-sm font-bold leading-snug text-ink">{vivaPrompt.question}</p>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="sr-only">{vivaPrompt.question}</legend>
              {vivaPrompt.options.map((option, index) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-start gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-2 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'titration-viva-' + vivaPrompt.id}
                    checked={vivaSelectedIndex === index}
                    onChange={() => onVivaSelect(index)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#F3722C]"
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold leading-snug text-ink-2">
              Record Book: {CHEMISTRY_RECORD_BOOK_MARKS} marks (physical notebook reference, not auto-graded)
              {' · '}
              Chemistry paper total: {CHEMISTRY_PAPER_TOTAL_MARKS} marks
            </p>
            <p className="text-[11px] font-semibold leading-snug text-ink-3">{INTERNAL_SPLIT_NOTE}</p>
            <Button
              id="titration-submit-btn"
              variant={highlightSubmit ? 'mango' : 'primary'}
              sfx={false}
              disabled={submitted}
              onClick={onSubmit}
              className="w-full"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              {submitted ? 'Attempt Submitted' : 'Submit Attempt & Grade (5 Verified Marks)'}
            </Button>
          </div>
        </div>
      </div>

      {/* Practice Readiness Checklist: live in Guided Practice, hidden during Exam Test until submission */}
      {!examMode ? (
        <div
          id="titration-readiness"
          className="comic-card-soft flex flex-col gap-2.5 p-4"
          data-readiness-live="true"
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
                  <span className="text-[11px] font-semibold leading-snug text-ink-2">{item.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
        </>
      )}
    </div>
  );
}
