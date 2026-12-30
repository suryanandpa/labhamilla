/**
 * Virtual Microscope tactile controls (MIT License): revolving nosepiece buttons, coarse & fine
 * focus, lamp brightness, stage pan drag handle + arrow-key nudges. Every target is ≥ 44px.
 */
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  COARSE_MAX,
  COARSE_MIN,
  FINE_MAX,
  FINE_MIN,
  MICROSCOPE_OBJECTIVES,
  OBJECTIVE_SPECS,
  PAN_NUDGE,
  clampPan,
  type MicroscopeState,
  type ObjectiveMagnification,
} from './engine';

export interface MicroscopeControlsProps {
  state: MicroscopeState;
  /** False during Watch How: controls stay visible but inert. */
  interactive: boolean;
  examMode: boolean;
  focusLocked: boolean;
  focusPercent: number;
  highlightTargetId?: string | null;
  onChangeObjective: (objective: ObjectiveMagnification) => void;
  onChangeCoarse: (value: number) => void;
  onChangeFine: (value: number) => void;
  onChangeBrightness: (value: number) => void;
  onSetPan: (x: number, y: number) => void;
  onNudgePan: (dx: number, dy: number) => void;
}

const COACH_RING_CLASS = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

const SLIDER_CLASS =
  'h-11 w-full min-w-0 cursor-pointer accent-[#F3722C] disabled:cursor-not-allowed disabled:opacity-60';

function signed(value: number): string {
  return (value > 0 ? '+' : '') + value;
}

export function MicroscopeControls({
  state,
  interactive,
  examMode,
  focusLocked,
  focusPercent,
  highlightTargetId,
  onChangeObjective,
  onChangeCoarse,
  onChangeFine,
  onChangeBrightness,
  onSetPan,
  onNudgePan,
}: MicroscopeControlsProps) {
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const activeSpec = OBJECTIVE_SPECS[state.objective];

  const handleDragPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, panX: state.panX, panY: state.panY };
  };
  const handleDragPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const start = dragRef.current;
    if (!interactive || !start) return;
    onSetPan(start.panX + (event.clientX - start.x) / 2, start.panY + (event.clientY - start.y) / 2);
  };
  const handleDragPointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };
  const handleDragKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onNudgePan(-PAN_NUDGE, 0);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onNudgePan(PAN_NUDGE, 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      onNudgePan(0, -PAN_NUDGE);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      onNudgePan(0, PAN_NUDGE);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const home = clampPan(0, 0);
      onSetPan(home.x, home.y);
    }
  };

  return (
    <div className="flex flex-col gap-3" data-microscope-controls="true">
      {/* ------------------------- Revolving nosepiece ------------------------- */}
      <section
        id="microscope-objective-ring"
        aria-label="Objective lens"
        className={
          'rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_3px_0_var(--shadow-ink)] ' +
          (highlightTargetId === 'microscope-objective-ring' ? COACH_RING_CLASS : '')
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="micro-label">Objective</span>
          <Badge tone={focusLocked ? 'ok' : 'warn'}>{focusLocked ? 'Focus locked' : 'Blurry'}</Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Pick objective lens">
          {MICROSCOPE_OBJECTIVES.map((objective) => {
            const active = state.objective === objective;
            return (
              <Button
                key={objective}
                variant={active ? 'mango' : 'secondary'}
                size="sm"
                sfx={false}
                disabled={!interactive}
                aria-pressed={active}
                onClick={() => onChangeObjective(objective)}
                className="min-w-16"
              >
                {OBJECTIVE_SPECS[objective].label}
              </Button>
            );
          })}
          <span className="mono-num ml-auto text-xs font-bold text-ink-3">
            {examMode ? 'Lens ' + activeSpec.label : 'Focus ' + focusPercent + '%'}
          </span>
        </div>
        <p className="mt-2 text-xs font-semibold leading-relaxed text-ink-2">{activeSpec.blurb}</p>

        {/* Coarse focus */}
        <div className="mt-3 border-t-2 border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="microscope-coarse-slider" className="micro-label">
              Coarse focus
            </label>
            <span className="mono-num text-xs font-bold text-ink">
              {interactive ? state.coarse : '—'}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Coarse focus minus 5"
              onClick={() => onChangeCoarse(state.coarse - 5)}
            >
              −5
            </Button>
            <input
              id="microscope-coarse-slider"
              type="range"
              min={COARSE_MIN}
              max={COARSE_MAX}
              step={1}
              value={state.coarse}
              disabled={!interactive}
              aria-label="Coarse focus"
              aria-valuetext={state.coarse + ' of 100'}
              onChange={(event) => onChangeCoarse(Number(event.target.value))}
              className={SLIDER_CLASS}
            />
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Coarse focus plus 5"
              onClick={() => onChangeCoarse(state.coarse + 5)}
            >
              +5
            </Button>
          </div>
        </div>

        {/* Fine focus */}
        <div className="mt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="microscope-fine-slider" className="micro-label">
              Fine focus
            </label>
            <span className="mono-num text-xs font-bold text-ink">
              {interactive ? signed(state.fine) : '—'}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Fine focus minus 1"
              onClick={() => onChangeFine(state.fine - 1)}
            >
              −1
            </Button>
            <input
              id="microscope-fine-slider"
              type="range"
              min={FINE_MIN}
              max={FINE_MAX}
              step={0.5}
              value={state.fine}
              disabled={!interactive}
              aria-label="Fine focus"
              aria-valuetext={signed(state.fine)}
              onChange={(event) => onChangeFine(Number(event.target.value))}
              className={SLIDER_CLASS}
            />
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Fine focus plus 1"
              onClick={() => onChangeFine(state.fine + 1)}
            >
              +1
            </Button>
          </div>
        </div>
      </section>

      {/* ------------------------- Stage pan + lamp brightness ------------------------- */}
      <section
        id="microscope-stage-lamp"
        aria-label="Stage and lamp"
        className={
          'rounded-card border-[2.5px] border-rim bg-card p-3 shadow-[0_3px_0_var(--shadow-ink)] ' +
          (highlightTargetId === 'microscope-stage-lamp' ? COACH_RING_CLASS : '')
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="micro-label">Stage &amp; lamp</span>
          <span className="mono-num text-xs font-bold text-ink-3">
            Pan X {signed(state.panX)} · Y {signed(state.panY)}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <DragHandle
            label="Drag to pan the stage, or use arrow keys"
            orientation="horizontal"
            disabled={!interactive}
            onPointerDown={handleDragPointerDown}
            onPointerMove={handleDragPointerMove}
            onPointerUp={handleDragPointerEnd}
            onPointerCancel={handleDragPointerEnd}
            onKeyDown={handleDragKeyDown}
          />
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            disabled={!interactive}
            aria-label="Pan stage left"
            onClick={() => onNudgePan(-PAN_NUDGE, 0)}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            disabled={!interactive}
            aria-label="Pan stage right"
            onClick={() => onNudgePan(PAN_NUDGE, 0)}
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            disabled={!interactive}
            aria-label="Pan stage up"
            onClick={() => onNudgePan(0, -PAN_NUDGE)}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            sfx={false}
            disabled={!interactive}
            aria-label="Pan stage down"
            onClick={() => onNudgePan(0, PAN_NUDGE)}
          >
            <ArrowDown className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            sfx={false}
            disabled={!interactive}
            onClick={() => onSetPan(0, 0)}
          >
            Centre stage
          </Button>
        </div>

        <div className="mt-3 border-t-2 border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="microscope-brightness-slider" className="micro-label">
              Lamp brightness
            </label>
            <span className="mono-num text-xs font-bold text-ink">
              {state.brightness}%
              {state.brightness === 100 ? ' · ideal' : state.brightness < 100 ? ' · dim' : ' · harsh'}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Dim lamp by 10 percent"
              onClick={() => onChangeBrightness(state.brightness - 10)}
            >
              −10
            </Button>
            <input
              id="microscope-brightness-slider"
              type="range"
              min={BRIGHTNESS_MIN}
              max={BRIGHTNESS_MAX}
              step={1}
              value={state.brightness}
              disabled={!interactive}
              aria-label="Lamp brightness in percent"
              aria-valuetext={state.brightness + ' percent'}
              onChange={(event) => onChangeBrightness(Number(event.target.value))}
              className={SLIDER_CLASS}
            />
            <Button
              variant="secondary"
              size="sm"
              sfx={false}
              disabled={!interactive}
              aria-label="Brighten lamp by 10 percent"
              onClick={() => onChangeBrightness(state.brightness + 10)}
            >
              +10
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
