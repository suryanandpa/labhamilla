import { useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { checkMeasurement } from '@/utils/unitChecker';
import { playSfx } from '@/utils/sfx';
import {
  SLOT_SPECS,
  applyZeroCorrection,
  combineMmReading,
  formatMm,
  formatSignedMm,
  type MeasuredSlotId,
  type RadiusUnit,
  type SpherometerFormulaChecks,
  type SpherometerRadiusEntry,
  type SpherometerSlotId,
  type SpherometerVivaPrompt,
} from './engine';

type ResultKey = 'meanPlate' | 'meanH' | 'radius';

export interface ReadingFormProps {
  activeSlot: SpherometerSlotId;
  examMode: boolean;
  /** True LC & zero error (used ONLY for Guided Practice checks; never shown in Exam Test!). */
  trueZeroErrorMm: number;
  formulaChecks: SpherometerFormulaChecks;
  onFormulaChecksChange: (next: SpherometerFormulaChecks) => void;
  enteredLcMm: string;
  onEnteredLcChange: (next: string) => void;
  enteredZeroErrorMm: string;
  onEnteredZeroErrorChange: (next: string) => void;
  onConfirmZeroCheck: (valueMm: number) => void;
  psrInput: string;
  onPsrInputChange: (next: string) => void;
  csrInput: string;
  onCsrInputChange: (next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  loggedCount: number;
  meanPlateRaw: string;
  meanHRaw: string;
  radius: SpherometerRadiusEntry;
  onMeanPlateChange: (next: string) => void;
  onMeanHChange: (next: string) => void;
  onRadiusChange: (next: SpherometerRadiusEntry) => void;
  trueValues: { meanPlateThicknessMm: number; meanHMm: number; radiusMm: number };
  vivaPrompt: SpherometerVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const FORMULA_OPTIONS: ReadonlyArray<{ key: keyof SpherometerFormulaChecks; label: string; marks: string }> = [
  { key: 'lcFormula', label: 'LC = Pitch / Circular divisions', marks: '1m' },
  { key: 'readingFormula', label: 'Reading = PSR + (CSR × LC)', marks: '1m' },
  { key: 'zeroRule', label: 'Corrected = Observed − Zero error', marks: '1m' },
  { key: 'radiusFormula', label: 'R = l²/(6h) + h/2; t = plane − plate', marks: '2m' },
];

/**
 * Compact setup, reading-logger, result/unit checker, viva selector, and 18-mark submit controls.
 * Strictly strips hints and auto-answers when examMode === true.
 */
export function ReadingForm({
  activeSlot,
  examMode,
  trueZeroErrorMm,
  formulaChecks,
  onFormulaChecksChange,
  enteredLcMm,
  onEnteredLcChange,
  enteredZeroErrorMm,
  onEnteredZeroErrorChange,
  onConfirmZeroCheck,
  psrInput,
  onPsrInputChange,
  csrInput,
  onCsrInputChange,
  onLogReading,
  readingFeedback,
  loggedCount,
  meanPlateRaw,
  meanHRaw,
  radius,
  onMeanPlateChange,
  onMeanHChange,
  onRadiusChange,
  trueValues,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  const [resultHints, setResultHints] = useState<Partial<Record<ResultKey, { ok: boolean; hint: string }>>>({});

  const parsedPsr = Number(psrInput.trim().replace(/\u2212/g, '-'));
  const parsedCsr = Number(csrInput.trim());
  const previewObserved =
    psrInput.trim() !== '' &&
    csrInput.trim() !== '' &&
    Number.isFinite(parsedPsr) &&
    Number.isFinite(parsedCsr)
      ? combineMmReading(parsedPsr, parsedCsr)
      : null;
  const parsedEnteredZe = Number(enteredZeroErrorMm.trim().replace(/\u2212/g, '-'));
  const previewZe = Number.isFinite(parsedEnteredZe) ? parsedEnteredZe : 0;

  const isMeasured = activeSlot !== 'plane-ref';
  const activeSpec = SLOT_SPECS[activeSlot];

  const handleCheckResult = (key: ResultKey) => {
    let next: { ok: boolean; hint: string };
    if (key === 'meanPlate') {
      const res = checkMeasurement(meanPlateRaw, {
        value: trueValues.meanPlateThicknessMm,
        unit: 'mm',
        relativeTolerance: 0.02,
      });
      next = { ok: res.ok, hint: res.hint };
    } else if (key === 'meanH') {
      const res = checkMeasurement(meanHRaw, {
        value: trueValues.meanHMm,
        unit: 'mm',
        relativeTolerance: 0.02,
      });
      next = { ok: res.ok, hint: res.hint };
    } else {
      const unit: RadiusUnit = radius.unit === 'cm' ? 'cm' : 'mm';
      const expected = unit === 'cm' ? trueValues.radiusMm / 10 : trueValues.radiusMm;
      const res = checkMeasurement(radius.rawValue, {
        value: expected,
        unit,
        relativeTolerance: 0.02,
      });
      next = { ok: res.ok, hint: res.hint };
    }
    setResultHints((prev) => ({ ...prev, [key]: next }));
    playSfx(next.ok ? 'ding-sparkle' : 'alla-thud');
  };

  const handleZeroRecord = () => {
    const val = Number(enteredZeroErrorMm.trim().replace(/\u2212/g, '-'));
    if (!Number.isFinite(val)) {
      if (!examMode) playSfx('alla-thud');
      return;
    }
    onConfirmZeroCheck(val);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Setup & Formula Confirmation (5 + 2 marks) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">1. Setup: LC &amp; Zero Error</h3>
            <Badge tone="neutral" mono>2 marks</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-ink-2">Least Count (mm)</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={enteredLcMm}
                onChange={(e) => onEnteredLcChange(e.target.value)}
                placeholder="e.g. 0.01…"
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-ink-2">Signed Zero Error (mm)</span>
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                value={enteredZeroErrorMm}
                onChange={(e) => onEnteredZeroErrorChange(e.target.value)}
                placeholder="e.g. 0.00 or +0.03…"
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" sfx={false} onClick={handleZeroRecord}>
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Save Zero Check
            </Button>
            {!examMode ? (
              <span className="mono-num text-xs font-semibold text-ink-2">
                Bench zero error: {formatSignedMm(trueZeroErrorMm)} mm
              </span>
            ) : null}
          </div>
        </div>

        <div className="comic-card-soft flex flex-col gap-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">2. Formula &amp; Principle</h3>
            <Badge tone="neutral" mono>5 marks</Badge>
          </div>
          <div className="grid gap-1.5">
            {FORMULA_OPTIONS.map((item) => (
              <label
                key={item.key}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-btn px-2 py-1 text-xs font-semibold text-ink hover:bg-card"
              >
                <input
                  type="checkbox"
                  checked={formulaChecks[item.key]}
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

      {/* Row 2: Active Slot Observation Logger (6 marks) */}
      <div className="comic-card-soft flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink">
            3. Log Reading — {activeSpec.dimensionLabel}
          </h3>
          <Badge tone={loggedCount >= 6 ? 'ok' : 'accent'} mono>
            {loggedCount} logged · 6 marks
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">PSR (mm)</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={psrInput}
              onChange={(e) => onPsrInputChange(e.target.value)}
              placeholder="e.g. 4.0…"
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">Circular Scale (0–99)</span>
            <input
              type="number"
              min={0}
              max={99}
              step={1}
              inputMode="numeric"
              value={csrInput}
              onChange={(e) => onCsrInputChange(e.target.value)}
              placeholder="0–99…"
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <Button
            id="sphe-log-btn"
            variant="primary"
            sfx={false}
            disabled={!isMeasured}
            onClick={onLogReading}
            className="min-h-11"
          >
            Log Reading
          </Button>
        </div>

        {!examMode && previewObserved !== null ? (
          <p className="mono-num text-xs font-semibold text-ink-2">
            Observed: {formatMm(previewObserved)} mm · Corrected ({formatSignedMm(previewZe)}):{' '}
            <strong className="text-ink">
              {formatMm(applyZeroCorrection(previewObserved, previewZe))} mm
            </strong>
          </p>
        ) : !isMeasured ? (
          <p className="text-xs font-semibold text-ink-2">
            Plane Ref saves to Apparatus Setup above. Pick a plate or curved-surface slot to log table rows.
          </p>
        ) : null}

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
      <div id="sphe-results" className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Results &amp; Units</h3>
            <Badge tone="neutral" mono>4 marks</Badge>
          </div>

          <div className="flex flex-col gap-1 border-b border-line pb-2.5">
            <span className="text-xs font-bold text-ink-2">Mean plate thickness t (mm)</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Mean plate thickness value"
                value={meanPlateRaw}
                onChange={(e) => onMeanPlateChange(e.target.value)}
                placeholder="e.g. 4.31 mm…"
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              {!examMode ? (
                <Button variant="secondary" size="sm" sfx={false} onClick={() => handleCheckResult('meanPlate')}>
                  Check
                </Button>
              ) : null}
            </div>
            {!examMode && resultHints.meanPlate ? (
              <p
                className={
                  'text-xs font-semibold ' +
                  (resultHints.meanPlate.ok ? 'text-palm-text' : 'text-alert-text')
                }
              >
                {resultHints.meanPlate.hint}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1 border-b border-line pb-2.5">
            <span className="text-xs font-bold text-ink-2">Mean screw depression h (mm)</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Mean screw depression value"
                value={meanHRaw}
                onChange={(e) => onMeanHChange(e.target.value)}
                placeholder="e.g. 3.24 mm…"
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              {!examMode ? (
                <Button variant="secondary" size="sm" sfx={false} onClick={() => handleCheckResult('meanH')}>
                  Check
                </Button>
              ) : null}
            </div>
            {!examMode && resultHints.meanH ? (
              <p
                className={
                  'text-xs font-semibold ' +
                  (resultHints.meanH.ok ? 'text-palm-text' : 'text-alert-text')
                }
              >
                {resultHints.meanH.hint}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">Radius of curvature R = l²/(6h) + h/2</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-label="Radius of curvature value"
                value={radius.rawValue}
                onChange={(e) => onRadiusChange({ ...radius, rawValue: e.target.value })}
                placeholder={radius.unit === 'cm' ? 'e.g. 9.24 cm…' : 'e.g. 92.36 mm…'}
                className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
              <select
                aria-label="Radius of curvature unit"
                value={radius.unit}
                onChange={(e) =>
                  onRadiusChange({ ...radius, unit: e.target.value as RadiusUnit })
                }
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-2.5 text-sm font-bold text-ink"
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
              </select>
              {!examMode ? (
                <Button variant="secondary" size="sm" sfx={false} onClick={() => handleCheckResult('radius')}>
                  Check
                </Button>
              ) : null}
            </div>
            {!examMode && resultHints.radius ? (
              <p
                className={
                  'text-xs font-semibold ' +
                  (resultHints.radius.ok ? 'text-palm-text' : 'text-alert-text')
                }
              >
                {resultHints.radius.hint}
              </p>
            ) : null}
          </div>
        </div>

        <div className="comic-card-soft flex flex-col justify-between gap-3 p-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-ink">5. Quick Viva</h3>
              <Badge tone="neutral" mono>1 mark</Badge>
            </div>
            <p className="text-sm font-bold leading-snug text-ink">{vivaPrompt.question}</p>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="sr-only">{vivaPrompt.question}</legend>
              {vivaPrompt.options.map((option, index) => (
                <label
                  key={option}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-btn border-2 border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-rim"
                >
                  <input
                    type="radio"
                    name={'sphe-viva-' + vivaPrompt.id}
                    checked={vivaSelectedIndex === index}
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
            onClick={onSubmitAttempt}
            className="w-full"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            Submit Attempt &amp; Grade (18 Marks)
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Shared helper returning how many unique measured slots are logged. */
export function countUniqueMeasuredSlots(slots: Iterable<MeasuredSlotId>): number {
  return new Set(slots).size;
}
