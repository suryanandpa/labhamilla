/**
 * Virtual Microscope observation form (MIT License): catalog-aligned observation fields,
 * Save observation (pushes a row into the live Observations table) and Submit Attempt.
 * Field helpers/placeholders are neutralised during Exam Test.
 */
import { Check, Circle, Save, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { MicroscopeLabConfig } from './engine';

export interface ReadingFeedback {
  tone: 'ok' | 'bad';
  text: string;
}

export interface MicroscopeReadingFormProps {
  lab: MicroscopeLabConfig;
  examMode: boolean;
  /** True during Watch How: all inputs and buttons go inert. */
  disabled: boolean;
  values: Readonly<Record<string, string>>;
  issues: Readonly<Record<string, string>>;
  feedback: ReadingFeedback | null;
  savedCount: number;
  /** True when at least one saved row passed evaluateObservation. */
  validSavedCount: number;
  focusLockedAtWorkingObjective: boolean;
  scannedAtLowPower: boolean;
  movedStageOrLamp: boolean;
  hasSketchNote: boolean;
  submitted: boolean;
  highlightTargetId?: string | null;
  onChangeValue: (key: string, value: string) => void;
  onSaveObservation: () => void;
  onSubmitAttempt: () => void;
}

const INPUT_CLASS =
  'min-h-11 w-full rounded-btn border-[2.5px] border-rim bg-card px-3 py-2 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-[color:var(--alert)]';

export function MicroscopeReadingForm({
  lab,
  examMode,
  disabled,
  values,
  issues,
  feedback,
  savedCount,
  validSavedCount,
  focusLockedAtWorkingObjective,
  scannedAtLowPower,
  movedStageOrLamp,
  hasSketchNote,
  submitted,
  highlightTargetId,
  onChangeValue,
  onSaveObservation,
  onSubmitAttempt,
}: MicroscopeReadingFormProps) {
  const subjectWord = lab.subject === 'zoology' ? 'Zoology' : 'Botany';
  const checklist = [
    {
      id: 'focus',
      label: 'Focus locked at 40× or higher',
      done: focusLockedAtWorkingObjective,
    },
    {
      id: 'scan',
      label: 'Scanned at 10× and moved stage or lamp',
      done: scannedAtLowPower && movedStageOrLamp,
    },
    {
      id: 'observation',
      label: 'Valid observation saved',
      done: validSavedCount >= 1,
    },
    {
      id: 'sketch',
      label: 'Sketch remark added',
      done: hasSketchNote,
    },
  ];

  return (
    <section
      id="microscope-reading-form"
      aria-label="Observation notebook"
      className={
        'rounded-card border-[2.5px] border-rim bg-card p-3.5 shadow-[0_3px_0_var(--shadow-ink)] ' +
        (highlightTargetId === 'microscope-reading-form'
          ? 'outline outline-[3px] outline-offset-2 outline-[#FFA559]'
          : '')
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-ink">Observation notebook</h3>
        <span className="mono-num text-xs font-bold text-ink-3">
          Saved {savedCount} {savedCount === 1 ? 'row' : 'rows'}
        </span>
      </div>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
        {examMode
          ? 'Record what you see under the microscope in your own words. Rows appear in the Observations tab.'
          : lab.taskBrief}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {lab.fields.map((field) => {
          const id = 'microscope-field-' + field.key;
          const issue = issues[field.key];
          const helperId = field.helper ? id + '-helper' : undefined;
          const errorId = issue ? id + '-error' : undefined;
          const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined;
          const isFullWidth = field.key === 'sketch_note';
          const placeholder = examMode
            ? field.kind === 'integer'
              ? 'Whole number'
              : 'Type your answer'
            : field.placeholder;

          return (
            <div key={field.key} className={isFullWidth ? 'sm:col-span-2' : undefined}>
              <label htmlFor={id} className="micro-label">
                {field.label}
                {field.required ? (
                  <span className="text-accent-text" aria-hidden="true">
                    {' '}*
                  </span>
                ) : (
                  <span className="font-normal normal-case text-ink-3"> (optional)</span>
                )}
              </label>
              <input
                id={id}
                type="text"
                inputMode={field.kind === 'integer' ? 'numeric' : undefined}
                autoComplete="off"
                spellCheck={field.kind === 'text'}
                value={values[field.key] ?? ''}
                placeholder={placeholder}
                disabled={disabled}
                aria-required={field.required || undefined}
                aria-invalid={issue ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => onChangeValue(field.key, event.target.value)}
                className={INPUT_CLASS + ' mt-1'}
              />
              {!examMode && field.helper ? (
                <p id={helperId} className="mt-1 text-[11px] font-semibold leading-snug text-ink-3">
                  {field.helper}
                </p>
              ) : null}
              {issue ? (
                <p id={errorId} className="mt-1 text-[11px] font-bold leading-snug text-[color:var(--alert)]">
                  {issue}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {feedback ? (
        <p
          role="status"
          className={
            'mt-3 rounded-btn border-2 px-3 py-2 text-xs font-bold leading-relaxed ' +
            (feedback.tone === 'ok'
              ? 'border-[color:var(--palm)] bg-[color:var(--palm-soft,#EAF8EC)] text-ink'
              : 'border-[color:var(--alert)] bg-[color:var(--alert-soft,#FDECEA)] text-ink')
          }
        >
          {feedback.text}
        </p>
      ) : null}

      {!examMode ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Practice readiness checkpoints">
          {checklist.map((item) => (
            <li
              key={item.id}
              className={
                'inline-flex items-center gap-1.5 rounded-full border-2 border-rim px-2.5 py-1 text-[11px] font-bold ' +
                (item.done ? 'bg-[#1DB954] text-[#1A1412]' : 'bg-subtle text-ink-2')
              }
            >
              {item.done ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Circle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
        <Button variant="mango" size="md" disabled={disabled} onClick={onSaveObservation}>
          <Save className="h-4 w-4" aria-hidden="true" />
          Save observation
        </Button>
        <Button variant="primary" size="md" disabled={disabled} onClick={onSubmitAttempt}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {submitted ? 'Submit again' : 'Submit Attempt'}
        </Button>
        <span className="text-[11px] font-semibold leading-snug text-ink-3">
          {examMode
            ? 'Practice readiness is scored on 4 checkpoints. ' +
              subjectWord +
              ' sub-marks await the official DHSE circular.'
            : 'Ready when the 4 practice checkpoints are ticked.'}
        </span>
      </div>
    </section>
  );
}
