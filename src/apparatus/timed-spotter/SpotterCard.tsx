/**
 * Timed Spotter question card (MIT License): lazy micrograph with a warm LabBuddy placeholder,
 * the identification question and the deterministically shuffled option buttons.
 *
 * Exam Test spoiler guard: the card only ever receives already-redacted `SpotterCardMeta`
 * (neutral "Spotter N" label + alt, no title/species/Wikimedia data) and `info` is passed only
 * after the station is locked (practice) or the attempt is submitted (exam). Option buttons
 * carry no correctness marker — they only mirror the student's selection through aria-pressed.
 */
import { Check, CircleAlert } from 'lucide-react';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  STATION_OUTCOME_LABEL,
  optionLabelFor,
  type SpotterCardMeta,
  type SpotterInfo,
  type StationOutcome,
} from './engine';

export const SPOTTER_COACH_RING_CLASS = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

export interface SpotterCardProps {
  meta: SpotterCardMeta;
  /** 1-based position in the deck. */
  position: number;
  total: number;
  imageUrl: string | null;
  imageError: boolean;
  loading: boolean;
  /** Every deck card id in this station's deterministic shuffled order. */
  optionIds: readonly string[];
  selectedOptionId: string | null;
  /** True when the identification can no longer be changed. */
  locked: boolean;
  /** False during Watch How, after submission and while a station is locked. */
  interactive: boolean;
  /** True once the model identification may be shown (practice lock or exam submission). */
  reveal: boolean;
  /** Model identification; strictly null while hidden. */
  info: SpotterInfo | null;
  /** Station outcome; only supplied once revealed. */
  outcome: StationOutcome | null;
  examMode: boolean;
  highlightCard?: boolean;
  highlightOptions?: boolean;
  onSelectOption: (optionId: string) => void;
}

export function SpotterCard({
  meta,
  position,
  total,
  imageUrl,
  imageError,
  loading,
  optionIds,
  selectedOptionId,
  locked,
  interactive,
  reveal,
  info,
  outcome,
  examMode,
  highlightCard = false,
  highlightOptions = false,
  onSelectOption,
}: SpotterCardProps) {
  const questionHelp = examMode
    ? 'Choose one identification. The strict station timer locks your choice when it runs out.'
    : reveal
      ? 'Check the model identification below against the characters you noted.'
      : 'Choose one identification. You can change it until you check your answer or move to the next spotter.';

  return (
    <section
      id="spotter-card"
      aria-label={'Spotter card ' + position}
      data-spotter-card="true"
      className={
        'rounded-card border-[2.5px] border-rim bg-card p-3.5 shadow-[0_4px_0_var(--shadow-ink)] ' +
        (highlightCard ? SPOTTER_COACH_RING_CLASS : '')
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="subject">{meta.label}</Badge>
        <span className="mono-num text-xs font-bold text-ink-3">
          {'Spotter ' + position + ' of ' + total}
        </span>
      </div>

      {/* Micrograph stage: lazy .webp or warm cream / sand LabBuddy placeholder (zero blue).
          Rendered as an SVG <image> so the bundled asset URL stays same-origin and letterboxes
          cleanly inside the chunky frame (same pattern as the Virtual Microscope eyepiece). */}
      <div className="mt-2.5 overflow-hidden rounded-card border-[2.5px] border-rim bg-elevated">
        {imageUrl && !imageError ? (
          <svg
            viewBox="0 0 600 400"
            role="img"
            aria-label={meta.alt}
            preserveAspectRatio="xMidYMid meet"
            className="block h-auto max-h-[340px] w-full select-none bg-elevated"
          >
            <image
              href={imageUrl}
              x="0"
              y="0"
              width="600"
              height="400"
              preserveAspectRatio="xMidYMid meet"
            />
          </svg>
        ) : (
          <div className="bench-grid flex min-h-[220px] flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
            {imageError ? (
              <>
                <CircleAlert className="h-7 w-7 text-alert-text" aria-hidden="true" />
                <p className="text-sm font-bold text-ink">Spotter image failed to load</p>
                <p className="max-w-xs text-xs font-semibold leading-relaxed text-ink-2">
                  The offline slide chunk is missing. Reload once to retry the lazy import.
                </p>
              </>
            ) : (
              <>
                <span className="relative flex h-24 w-24 items-center justify-center rounded-full border-[2.5px] border-rim bg-elevated shadow-[0_3px_0_var(--shadow-ink)]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-2 rounded-full border-2 border-dashed border-line-strong opacity-70"
                  />
                  <LabBuddy mood="coaching" size={62} animate />
                </span>
                <p className="text-xs font-bold text-ink-2">
                  {loading ? 'Loading the spotter micrograph...' : 'Spotter micrograph'}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {meta.usage && meta.magnification ? (
        <p className="mt-1.5 text-[11px] font-semibold leading-snug text-ink-3">
          {meta.usage} <span>({meta.magnification})</span>
        </p>
      ) : null}

      <div
        id="spotter-options"
        className={'mt-3 rounded-card ' + (highlightOptions ? SPOTTER_COACH_RING_CLASS : '')}
      >
        <p className="font-display text-base font-bold leading-snug text-ink">
          Identify the organism in this spotter.
        </p>
        <p className="mt-0.5 text-xs font-semibold leading-relaxed text-ink-2">{questionHelp}</p>
        <div
          role="group"
          aria-label="Identification options"
          className="mt-2 flex flex-wrap gap-2"
        >
          {optionIds.map((optionId, index) => {
            const selected = optionId === selectedOptionId;
            return (
              <Button
                key={optionId}
                variant={selected ? 'mango' : 'secondary'}
                size="sm"
                sfx={false}
                disabled={!interactive || locked}
                aria-pressed={selected}
                data-option-index={index}
                onClick={() => onSelectOption(optionId)}
                className="min-h-11 max-w-full whitespace-normal text-left"
              >
                {optionLabelFor(optionId)}
              </Button>
            );
          })}
        </div>
      </div>

      {reveal && info ? (
        <div
          className="mt-3 rounded-card border-2 border-line-strong bg-elevated p-3"
          data-spotter-reveal="true"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="micro-label">Model identification</p>
            {outcome ? (
              <Badge
                tone={outcome === 'correct' ? 'ok' : outcome === 'wrong' ? 'bad' : 'neutral'}
              >
                {outcome === 'correct' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                {STATION_OUTCOME_LABEL[outcome]}
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 font-display text-base font-bold leading-snug text-ink">
            {info.species}
          </p>
          <p className="text-xs font-bold leading-relaxed text-subject-text">{info.group}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-semibold leading-relaxed text-ink-2">
            {info.characters.map((line) => (
              <li key={line}>{line}</li>
            ))}
            {info.adaptation ? (
              <li key="adaptation">
                <span className="font-bold text-ink">Adaptation:</span> {info.adaptation}
              </li>
            ) : null}
            {info.importance ? (
              <li key="importance">
                <span className="font-bold text-ink">Economic / ecological importance:</span>{' '}
                {info.importance}
              </li>
            ) : null}
            {info.significance ? (
              <li key="significance">
                <span className="font-bold text-ink">Significance:</span> {info.significance}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
