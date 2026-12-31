/**
 * Anatomy models stage for `zoo-04-histology-models` (MIT License) — six original procedural
 * 2D SVG models with tappable part pills (Guided Practice only).
 *
 * - Picker labels: model titles in Guided Practice; neutral `Model N` during an active Exam Test.
 * - Part labels, functions and guided pre-fills are stripped from the DOM while `examActive`.
 * - Guided Practice: tapping a pill pre-fills `slide_or_model` (`Model — {title}`) and `features`
 *   (`{label} — {function}`) through the same reading-form fill path the hotspots use.
 */
import { useState, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { playSfx } from '@/utils/sfx';
import { AnatomyModelArt } from './anatomyModelArt';
import {
  ANATOMY_PALETTE as P,
  ANATOMY_VIEWBOX,
  getAnatomyModel,
  type AnatomyModelPart,
  type AnatomyModelSpec,
} from './anatomyModelSpecs';

export interface AnatomyModelsProps {
  labId: string;
  models: readonly string[];
  /** True while an Exam Test attempt is active (before submission): labels and pre-fills stripped. */
  examActive: boolean;
  /** False during Watch How and Exam Test: the model picker and part pills go inert. */
  interactive?: boolean;
  onGuidedFill: (fill: { slideOrModel: string; features: string }) => void;
}

const PILL_HEIGHT = 30;

function partKeyDown(event: KeyboardEvent<SVGGElement>, activate: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    activate();
  }
}

/** Chunky part pill in the right-hand column of the stage (same look as the hotspot tags). */
function ModelPill({
  x,
  y,
  label,
  tone,
}: {
  x: number;
  y: number;
  label: string;
  tone: 'mango' | 'accent';
}) {
  const fill = tone === 'accent' ? P.accent : P.mango;
  const width = Math.max(120, Math.round(label.length * 7.4 + 28));
  const rx = x - width / 2;
  const ry = y - PILL_HEIGHT / 2;
  return (
    <g>
      <rect x={rx + 3} y={ry + 4} width={width} height={PILL_HEIGHT} rx={15} fill={P.ink} />
      <rect x={rx} y={ry} width={width} height={PILL_HEIGHT} rx={15} fill={fill} stroke={P.ink} strokeWidth={2.5} />
      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={P.ink}
        fontSize="12.5"
        fontWeight="700"
        style={{ fontFamily: "'Fredoka', 'Nunito', sans-serif" }}
      >
        {label}
      </text>
    </g>
  );
}

export function AnatomyModels({
  labId,
  models,
  examActive,
  interactive = true,
  onGuidedFill,
}: AnatomyModelsProps) {
  const specs = models
    .map((id) => getAnatomyModel(id))
    .filter((spec): spec is AnatomyModelSpec => spec !== null);
  const [selectedId, setSelectedId] = useState<string | null>(() => models[0] ?? null);
  const [activePartId, setActivePartId] = useState<string | null>(null);

  if (specs.length === 0) return null;

  const activeIndex = Math.max(
    0,
    specs.findIndex((spec) => spec.id === selectedId),
  );
  const activeSpec = specs[activeIndex] ?? (specs[0] as AnatomyModelSpec);
  const showLabels = !examActive;
  const partInteractive = showLabels && interactive !== false && !examActive;
  const activePart: AnatomyModelPart | null =
    showLabels && activePartId
      ? activeSpec.parts.find((part) => part.id === activePartId) ?? null
      : null;

  const handleSelectModel = (id: string) => {
    if (interactive === false || examActive) return;
    playSfx('whoosh-snap');
    setSelectedId(id);
    setActivePartId(null);
  };

  const handlePart = (part: AnatomyModelPart) => {
    if (!partInteractive) return;
    playSfx('pop-bubble');
    setActivePartId(part.id);
    onGuidedFill({
      slideOrModel: 'Model — ' + activeSpec.title,
      features: part.label + ' — ' + part.function,
    });
  };

  return (
    <section
      id="anatomy-models"
      aria-label="Anatomy models"
      data-anatomy-models="true"
      data-anatomy-lab={labId}
      className="rounded-card border-[2.5px] border-rim bg-card p-3.5 shadow-[0_4px_0_var(--shadow-ink)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-ink">Anatomy models</h3>
        <Badge tone="outline" mono>
          {showLabels ? 'Guided labelling' : 'Exam Test'}
        </Badge>
      </div>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-2">
        {examActive
          ? 'Exam Test: model names and part labels stay hidden until you submit. Study the drawing and log what you can see.'
          : 'Pick a model, then tap a labelled part to study its function. In Guided Practice a tap also pre-fills the slide / model row.'}
      </p>

      <div
        id="anatomy-model-picker"
        role="group"
        aria-label="Pick an anatomy model"
        className="mt-2.5 flex flex-wrap gap-2"
      >
        {specs.map((spec, index) => {
          const active = spec.id === activeSpec.id;
          return (
            <Button
              key={spec.id}
              variant={active ? 'mango' : 'secondary'}
              size="sm"
              sfx={false}
              disabled={interactive === false || examActive}
              aria-pressed={active}
              onClick={() => handleSelectModel(spec.id)}
              className="max-w-full whitespace-normal text-left"
            >
              {showLabels ? spec.title : 'Model ' + (index + 1)}
            </Button>
          );
        })}
      </div>

      <div className="mt-2.5 overflow-hidden rounded-card border-[2.5px] border-rim bg-elevated">
        <svg
          viewBox={'0 0 ' + ANATOMY_VIEWBOX.width + ' ' + ANATOMY_VIEWBOX.height}
          role="img"
          aria-label={
            showLabels
              ? activeSpec.title + ' anatomy model — ' + activeSpec.viewNote
              : 'Anatomy model ' + (activeIndex + 1)
          }
          className="block h-auto w-full select-none"
        >
          <g transform="translate(20 10)">
            <AnatomyModelArt modelId={activeSpec.id} />
          </g>
          {showLabels
            ? activeSpec.parts.map((part) => {
                const active = part.id === activePartId;
                const activate = () => handlePart(part);
                return (
                  <g
                    key={part.id}
                    role="button"
                    tabIndex={partInteractive ? 0 : -1}
                    aria-label={'Study ' + part.label}
                    aria-pressed={active}
                    data-model-part={part.id}
                    onClick={activate}
                    onKeyDown={(event) => partKeyDown(event, activate)}
                    className={partInteractive ? 'cursor-pointer' : 'pointer-events-none'}
                  >
                    <ModelPill x={part.x} y={part.y} label={part.label} tone={active ? 'accent' : 'mango'} />
                  </g>
                );
              })
            : null}
        </svg>
      </div>

      {showLabels ? (
        <div className="mt-2 flex flex-col gap-1.5">
          <p className="text-[11px] font-semibold leading-snug text-ink-3">
            {activeSpec.title} · {activeSpec.viewNote}
          </p>
          {activePart ? (
            <p
              role="status"
              className="rounded-btn border-2 border-rim bg-mango/40 px-3 py-2 text-xs font-semibold leading-relaxed text-ink"
            >
              <span className="font-bold">{activePart.label}:</span> {activePart.function}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
