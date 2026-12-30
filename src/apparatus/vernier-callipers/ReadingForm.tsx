import { useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { checkMeasurement } from '@/utils/unitChecker';
import { playSfx } from '@/utils/sfx';
import {
  SLOT_SPECS,
  applyZeroCorrection,
  combineReading,
  formatCm,
  formatSignedCm,
  type MeasuredSlotId,
  type VernierFormulaChecks,
  type VernierSlotId,
  type VernierVivaPrompt,
  type VernierVolumeEntry,
} from './engine';

export interface ReadingFormProps {
  activeSlot: VernierSlotId;
  examMode: boolean;
  /** True LC & zero error (used ONLY for Guided Practice checks; never shown in Exam Test!). */
  trueZeroErrorCm: number;
  formulaChecks: VernierFormulaChecks;
  onFormulaChecksChange: (next: VernierFormulaChecks) => void;
  enteredLcCm: string;
  onEnteredLcChange: (next: string) => void;
  enteredZeroErrorCm: string;
  onEnteredZeroErrorChange: (next: string) => void;
  onConfirmZeroCheck: (valueCm: number) => void;
  msrInput: string;
  onMsrInputChange: (next: string) => void;
  vcInput: string;
  onVcInputChange: (next: string) => void;
  onLogReading: () => void;
  readingFeedback: { tone: 'ok' | 'bad'; text: string } | null;
  loggedCount: number;
  volumes: {
    sphere: VernierVolumeEntry;
    cylinder: VernierVolumeEntry;
    block: VernierVolumeEntry;
  };
  onVolumeChange: (body: 'sphere' | 'cylinder' | 'block', next: VernierVolumeEntry) => void;
  trueVolumesCm3: { sphere: number; cylinder: number; block: number };
  vivaPrompt: VernierVivaPrompt;
  vivaSelectedIndex: number | null;
  onVivaSelect: (index: number) => void;
  onSubmitAttempt: () => void;
  highlightSubmit?: boolean;
}

const FORMULA_OPTIONS: ReadonlyArray<{ key: keyof VernierFormulaChecks; label: string; marks: string }> = [
  { key: 'lcFormula', label: 'LC = 1 MSD − 1 VSD = 1 MSD / n', marks: '1m' },
  { key: 'readingFormula', label: 'Reading = MSR + (VC × LC)', marks: '1m' },
  { key: 'zeroRule', label: 'Corrected = Observed − Zero error', marks: '1m' },
  { key: 'volumeFormulas', label: 'V = πd³/6, πd²h/4, l × b × t', marks: '2m' },
];

/**
 * Compact setup, reading-logger, volume/unit checker, viva selector, and 18-mark submit controls.
 * Strictly strips hints and auto-answers when examMode === true.
 */
export function ReadingForm({
  activeSlot,
  examMode,
  trueZeroErrorCm,
  formulaChecks,
  onFormulaChecksChange,
  enteredLcCm,
  onEnteredLcChange,
  enteredZeroErrorCm,
  onEnteredZeroErrorChange,
  onConfirmZeroCheck,
  msrInput,
  onMsrInputChange,
  vcInput,
  onVcInputChange,
  onLogReading,
  readingFeedback,
  loggedCount,
  volumes,
  onVolumeChange,
  trueVolumesCm3,
  vivaPrompt,
  vivaSelectedIndex,
  onVivaSelect,
  onSubmitAttempt,
  highlightSubmit = false,
}: ReadingFormProps) {
  const [unitCheckHints, setUnitCheckHints] = useState<Partial<Record<'sphere' | 'cylinder' | 'block', { ok: boolean; hint: string }>>>({});

  const parsedMsr = Number(msrInput.trim().replace(/\u2212/g, '-'));
  const parsedVc = Number(vcInput.trim());
  const previewObserved =
    msrInput.trim() !== '' &&
    vcInput.trim() !== '' &&
    Number.isFinite(parsedMsr) &&
    Number.isFinite(parsedVc)
      ? combineReading(parsedMsr, parsedVc)
      : null;
  const parsedEnteredZe = Number(enteredZeroErrorCm.trim().replace(/\u2212/g, '-'));
  const previewZe = Number.isFinite(parsedEnteredZe) ? parsedEnteredZe : 0;

  const isMeasured = activeSlot !== 'zero-check';
  const activeSpec = SLOT_SPECS[activeSlot];

  const handleCheckVolume = (body: 'sphere' | 'cylinder' | 'block') => {
    const entry = volumes[body];
    const expected = entry.unit === 'm³' ? trueVolumesCm3[body] * 1e-6 : trueVolumesCm3[body];
    const raw = entry.rawValue.trim();
    const withUnit = /\s*[a-zA-Z³^/]+$/.test(raw) ? raw : raw + ' ' + entry.unit;
    const res = checkMeasurement(withUnit, {
      value: expected,
      unit: entry.unit,
      relativeTolerance: 0.02,
    });
    setUnitCheckHints((prev) => ({ ...prev, [body]: { ok: res.ok, hint: res.hint } }));
    playSfx(res.ok ? 'ding-sparkle' : 'alla-thud');
  };

  const handleZeroRecord = () => {
    const val = Number(enteredZeroErrorCm.trim().replace(/\u2212/g, '-'));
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
              <span className="text-xs font-bold text-ink-2">Least Count (cm)</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={enteredLcCm}
                onChange={(e) => onEnteredLcChange(e.target.value)}
                placeholder="e.g. 0.01…"
                className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-ink-2">Signed Zero Error (cm)</span>
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                value={enteredZeroErrorCm}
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
                Bench zero error: {formatSignedCm(trueZeroErrorCm)} cm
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
            <span className="text-xs font-bold text-ink-2">MSR (cm)</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={msrInput}
              onChange={(e) => onMsrInputChange(e.target.value)}
              placeholder="e.g. 2.1…"
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-ink-2">Vernier Coincidence (0–9)</span>
            <input
              type="number"
              min={0}
              max={9}
              step={1}
              inputMode="numeric"
              value={vcInput}
              onChange={(e) => onVcInputChange(e.target.value)}
              placeholder="0–9…"
              className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
            />
          </label>
          <Button
            id="vernier-log-btn"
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
            Observed: {formatCm(previewObserved)} cm · Corrected ({formatSignedCm(previewZe)}):{' '}
            <strong className="text-ink">
              {formatCm(applyZeroCorrection(previewObserved, previewZe))} cm
            </strong>
          </p>
        ) : !isMeasured ? (
          <p className="text-xs font-semibold text-ink-2">
            Zero Check saves to Apparatus Setup above. Pick Sphere, Cylinder, or Block to log table rows.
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

      {/* Row 3: Volume & SI Unit Checker (4 marks) + 1-mark Viva */}
      <div id="vernier-volumes" className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="comic-card-soft flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ink">4. Volumes &amp; SI Units</h3>
            <Badge tone="neutral" mono>4 marks</Badge>
          </div>

          {(['sphere', 'cylinder', 'block'] as const).map((body) => {
            const label =
              body === 'sphere'
                ? 'Sphere V (πd³/6)'
                : body === 'cylinder'
                  ? 'Cylinder V (πd²h/4)'
                  : 'Block V (l×b×t)';
            const entry = volumes[body];
            const feedback = unitCheckHints[body];
            return (
              <div key={body} className="flex flex-col gap-1 border-b border-line pb-2.5 last:border-b-0 last:pb-0">
                <span className="text-xs font-bold text-ink-2">{label}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={label + ' value'}
                    value={entry.rawValue}
                    onChange={(e) => onVolumeChange(body, { ...entry, rawValue: e.target.value })}
                    placeholder={entry.unit === 'm³' ? 'e.g. 5.13e-6…' : 'e.g. 5.13…'}
                    className="mono-num min-h-11 min-w-0 flex-1 basis-28 rounded-btn border-2 border-rim bg-card px-3 text-sm font-bold text-ink"
                  />
                  <select
                    aria-label={label + ' unit'}
                    value={entry.unit}
                    onChange={(e) =>
                      onVolumeChange(body, { ...entry, unit: e.target.value as 'cm³' | 'm³' })
                    }
                    className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-2.5 text-sm font-bold text-ink"
                  >
                    <option value="cm³">cm³</option>
                    <option value="m³">m³</option>
                  </select>
                  {!examMode ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      sfx={false}
                      onClick={() => handleCheckVolume(body)}
                    >
                      Check
                    </Button>
                  ) : null}
                </div>
                {!examMode && feedback ? (
                  <p
                    className={
                      'text-xs font-semibold ' +
                      (feedback.ok ? 'text-palm-text' : 'text-alert-text')
                    }
                  >
                    {feedback.hint}
                  </p>
                ) : null}
              </div>
            );
          })}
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
                    name={'vernier-viva-' + vivaPrompt.id}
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
