import { Check } from 'lucide-react';
import { playSfx } from '@/utils/sfx';
import { cn } from '@/utils/cn';
import { SLOT_IDS, SLOT_SPECS, type MeasuredSlotId, type VernierSlotId } from './engine';

export interface ObjectTrayProps {
  activeSlot: VernierSlotId;
  zeroChecked: boolean;
  loggedSlots: ReadonlySet<MeasuredSlotId>;
  highlightSlotId?: VernierSlotId | null;
  examMode: boolean;
  /** Watch How walkthrough: tray pills are visible but locked while the demo plays. */
  disabled?: boolean;
  onSelect: (slotId: VernierSlotId) => void;
}

/**
 * 7 chunky tactile object-selector pills (Zero Check + 6 measured slots).
 * Every button clears >= 44px touch target height for budget phones.
 */
export function ObjectTray({
  activeSlot,
  zeroChecked,
  loggedSlots,
  highlightSlotId,
  examMode,
  disabled = false,
  onSelect,
}: ObjectTrayProps) {
  return (
    <div
      id="vernier-object-tray"
      role="radiogroup"
      aria-label="Object and dimension selector"
      className="flex flex-wrap gap-2"
    >
      {SLOT_IDS.map((slotId) => {
        const spec = SLOT_SPECS[slotId];
        const selected = slotId === activeSlot;
        const done = slotId === 'zero-check' ? zeroChecked : loggedSlots.has(slotId);
        const coachHint = !examMode && highlightSlotId === slotId && !selected;

        return (
          <button
            key={slotId}
            id={'vernier-slot-' + slotId}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => {
              playSfx('tactile-clack');
              onSelect(slotId);
            }}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] px-3.5 py-2 font-display text-[13px] font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-75',
              selected
                ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                : coachHint
                  ? 'border-rim bg-mango text-[#1A1412] shadow-[0_3px_0_var(--shadow-ink)]'
                  : 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]',
            )}
          >
            {done ? (
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-rim bg-palm text-[#1A1412]"
                aria-hidden="true"
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            ) : null}
            <span>{spec.label}</span>
          </button>
        );
      })}
    </div>
  );
}
