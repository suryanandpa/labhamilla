/**
 * Lab-Table fullscreen scene shell (MIT License).
 *
 * Renders inside the workspace Bench tab: a tilted cartoon desktop (shelf band at the far
 * edge, bench surface dominating the frame, dock strip at the near edge) with one shared,
 * swappable shared room backdrop (`lt-backdrop`). Tap-to-pick is the primary path at 360 px;
 * pointer drag and the keyboard resolve through the SAME verb function.
 *
 * Exam Test: the scene consults the exam-guard seams for every conditional render, so no
 * outcome, hint, legend truth or reveal can appear before the student's own action.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { APPARATUS_TOKENS as T } from '../../tokens';
import type { LabObject, TableObjectSet } from '../objectModel';
import { isVessel, objectById } from '../objectModel';
import type { ReactionOutcome } from '../reactionTables';
import type { TableBeatRef } from '../eventLog';
import {
  IDLE_PROMPT_TEXT,
  carryGuidanceFor,
  dockSurfaceFor,
  resolvePairVerb,
  singleTargetVerbs,
  type TableVerbId,
} from '../verbs';
import { hintSurfaceVisible, opticalLoupeKind, outcomeVisible } from '../examGuard';
import { useInsideFullscreenStage } from '../../stageContext';
import {
  POUR_STREAM_DRAW_MS,
  POUR_STREAM_DROPLETS,
  POUR_STREAM_HIGHLIGHT,
  POUR_STREAM_STROKE,
  POUR_STREAM_TOTAL_MS,
  TABLE_VIEWBOX,
  ZOOM_LEVELS,
  breakpointForWidth,
  buildTableLayout,
  clampPan,
  clampZoom,
  closeUpCssTransition,
  closeUpFocusRect,
  closeUpTimeline,
  composeCloseUpTransform,
  isCloseUpVerb,
  placementById,
  pourStreamGeometry,
  stepZoom,
  type CloseUpFocus,
  type TableBreakpoint,
  type TableLayoutEntry,
} from './geometry';
import { BuretteGauge, OutcomeGlyph, TableObjectArt, ThermometerGauge } from './TableObjectArt';
import { TableBackdrop, deriveBackdropAnchors, type BackdropAnchors } from './TableBackdrop';

export interface LabTableSceneProps {
  objectSet: TableObjectSet;
  layoutEntries: readonly TableLayoutEntry[];
  /** Object currently in hand (tap-pick primary path), or null. */
  carryId: string | null;
  /** Outcome of the beat that just resolved; null before any action. */
  outcome: ReactionOutcome | null;
  /** Watching-partner quip for the last beat (outcome-blind flavour). */
  quip: string | null;
  quipNonce: number;
  /** Stage rail: labels only, never advice text. */
  stageOrder: readonly string[];
  stageLabels: Readonly<Record<string, string>>;
  stageCurrent: string;
  shelfLegend: readonly { id: string; label: string }[];
  examMode: boolean;
  /** Watch How: the bench replays a frame and ignores input. */
  demoMode: boolean;
  /** Object the active demo frame points at. */
  focusObjectId?: string | null;
  /** The latest logged beat — drives the action close-up camera. */
  lastBeat: TableBeatRef | null;
  /** Post-submit: the bench accepts no taps, so the dock stays quiet. */
  locked?: boolean;
  onActivate: (objectId: string) => void;
  onVerb: (verb: TableVerbId, actorId: string, targetId: string | null) => void;
}

export function LabTableScene(props: LabTableSceneProps) {
  const {
    objectSet,
    layoutEntries,
    carryId,
    outcome,
    quip,
    quipNonce,
    stageOrder,
    stageLabels,
    stageCurrent,
    shelfLegend,
    examMode,
    demoMode,
    focusObjectId,
    lastBeat,
    locked,
    onActivate,
    onVerb,
  } = props;

  const sceneRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);
  const dragRef = useRef<{ id: string; pointerId: number; moved: boolean } | null>(null);
  const lastVesselRef = useRef<string | null>(null);

  const [breakpoint, setBreakpoint] = useState<TableBreakpoint>(() =>
    breakpointForWidth(typeof window === 'undefined' ? 1280 : window.innerWidth),
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dismissedQuipNonce, setDismissedQuipNonce] = useState(0);
  const [carryLoupeId, setCarryLoupeId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  /** The last beat whose close-up already finished its hold (identity-keyed, one per beat). */
  const [releasedBeat, setReleasedBeat] = useState<TableBeatRef | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const insideStage = useInsideFullscreenStage();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setBreakpoint(breakpointForWidth(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /* Native fullscreen can be left from browser chrome (Escape, swipe, close button); keep in sync. */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onChange = () => {
      if (document.fullscreenElement === sceneRef.current) {
        setIsFullscreen(true);
      } else if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  /* Transient quip: ~2s, dismissible, never announced (decorative flavour). */
  useEffect(() => {
    if (!quip) return undefined;
    const nonce = quipNonce;
    const timer = window.setTimeout(() => setDismissedQuipNonce(nonce), 2200);
    return () => window.clearTimeout(timer);
  }, [quip, quipNonce]);

  const layout = useMemo(() => buildTableLayout(breakpoint, layoutEntries), [breakpoint, layoutEntries]);
  const viewBoxHeight = layout.viewBoxHeight;
  const anchors = useMemo<BackdropAnchors>(
    () => ({
      ...layout.desk,
      viewBoxHeight: layout.viewBoxHeight,
      ...deriveBackdropAnchors(layout),
    }),
    [layout],
  );

  /* Action close-up: hold the push for the beat's frame length, then release. */
  const closeUpForBeat =
    lastBeat && isCloseUpVerb(lastBeat.verb) ? closeUpTimeline(lastBeat.verb, reducedMotion) : null;
  const closeUpFocus: CloseUpFocus | null = closeUpForBeat && lastBeat
    ? closeUpFocusRect(layout, lastBeat.targetId ?? lastBeat.actorId)
    : null;

  useEffect(() => {
    if (!lastBeat || !isCloseUpVerb(lastBeat.verb)) return undefined;
    if (releasedBeat === lastBeat) return undefined;
    const timeline = closeUpTimeline(lastBeat.verb, reducedMotion);
    const focus = closeUpFocusRect(layout, lastBeat.targetId ?? lastBeat.actorId);
    if (!focus) return undefined;
    const timer = window.setTimeout(() => {
      setReleasedBeat(lastBeat);
    }, timeline.easeMs + timeline.holdMs);
    return () => window.clearTimeout(timer);
  }, [lastBeat, releasedBeat, reducedMotion, layout]);

  const pushActive = Boolean(
    closeUpForBeat && closeUpFocus && lastBeat && releasedBeat !== lastBeat,
  );
  const camera = pushActive && closeUpForBeat && closeUpFocus
    ? composeCloseUpTransform({
        zoom,
        pan,
        stageWidth: layout.stageWidth,
        stageHeight: layout.stageHeight,
        viewBoxWidth: TABLE_VIEWBOX.width,
        viewBoxHeight,
        focus: closeUpFocus,
        magnification: closeUpForBeat.magnification,
      })
    : { scale: 1, x: 0, y: 0 };
  let cameraTransition: string | undefined;
  if (closeUpForBeat && closeUpForBeat.mode === 'eased') {
    if (pushActive) {
      cameraTransition = closeUpCssTransition(closeUpForBeat.easeMs, closeUpForBeat.easeCurve);
    } else if (lastBeat && releasedBeat === lastBeat) {
      cameraTransition = closeUpCssTransition(closeUpForBeat.returnMs, closeUpForBeat.returnCurve);
    }
  }

  /* Pour beat juice: a neutral stream from the pouring vessel to the target mouth. */
  const pourStream = useMemo(
    () =>
      lastBeat?.verb === 'pour'
        ? pourStreamGeometry(layout, lastBeat.actorId, lastBeat.targetId ?? lastBeat.actorId)
        : null,
    [layout, lastBeat],
  );

  const carried: LabObject | undefined = carryId ? objectById(objectSet, carryId) : undefined;
  const dockSurface = dockSurfaceFor({ carryId, demoMode, locked });
  const outcomeAllowed = outcomeVisible(examMode ? 'exam' : 'learn', Boolean(outcome) && !demoMode);
  const hintsAllowed = hintSurfaceVisible(examMode ? 'exam' : 'learn') && !demoMode;
  /* Normal play only magnifies graduated instruments; Watch How keeps its focus loupe. */
  const loupeCandidateId = demoMode ? (focusObjectId ?? null) : (carryId ?? carryLoupeId);
  const loupeCandidate = loupeCandidateId ? objectById(objectSet, loupeCandidateId) : undefined;
  const loupeId =
    demoMode || (loupeCandidate && opticalLoupeKind(loupeCandidate.kind)) ? loupeCandidateId : null;
  const loupeObject = loupeId ? objectById(objectSet, loupeId) : undefined;
  const optical = Boolean(loupeObject && opticalLoupeKind(loupeObject.kind));
  const loupeAllowed = hintsAllowed || demoMode || (examMode && optical);
  const loupePlacement = loupeId ? placementById(layout, loupeId) : undefined;

  const placedIds = useMemo(
    () => new Set(layout.placements.map((placement) => placement.id)),
    [layout],
  );
  /* Every placed object the held object can act on (either direction, same pure verb matrix). */
  const validTargets = useMemo(() => {
    if (!carried) return [] as LabObject[];
    return objectSet.objects.filter((candidate) => {
      if (candidate.id === carried.id || !placedIds.has(candidate.id)) return false;
      return (
        resolvePairVerb(carried, candidate) !== null ||
        resolvePairVerb(candidate, carried) !== null
      );
    });
  }, [carried, objectSet, placedIds]);
  const validTargetIds = useMemo(
    () => new Set(validTargets.map((target) => target.id)),
    [validTargets],
  );

  const applyZoom = useCallback((next: number) => {
    const clamped = clampZoom(next);
    setZoom(clamped);
    setPan((current) => clampPan(current, clamped, layout.stageWidth, layout.stageHeight));
  }, [layout.stageHeight, layout.stageWidth]);

  const handleZoomStep = useCallback(
    (direction: 1 | -1) => {
      const next = stepZoom(zoom, direction);
      setZoom(next);
      setPan((current) => clampPan(current, next, layout.stageWidth, layout.stageHeight));
    },
    [layout.stageHeight, layout.stageWidth, zoom],
  );

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    try {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        const exit = document.exitFullscreen;
        if (typeof exit === 'function') {
          void Promise.resolve(exit.call(document)).catch(() => undefined);
        }
      }
    } catch {
      /* Fullscreen is a bonus, never a blocker. */
    }
  }, []);

  const handleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
      return;
    }
    setIsFullscreen(true);
    try {
      const target = sceneRef.current;
      if (target && typeof target.requestFullscreen === 'function') {
        void Promise.resolve(target.requestFullscreen()).catch(() => undefined);
      }
    } catch {
      /* The fixed bench overlay still fills the viewport without native fullscreen. */
    }
  }, [exitFullscreen, isFullscreen]);

  /* ------------------------------- Activation ----------------------------- */
  const activate = useCallback(
    (objectId: string) => {
      if (demoMode) return;
      const object = objectById(objectSet, objectId);
      if (object && isVessel(object)) lastVesselRef.current = objectId;
      setCarryLoupeId(objectId);
      onActivate(objectId);
    },
    [demoMode, objectSet, onActivate],
  );

  /* ------------------------------ Pointer drag ---------------------------- */
  const handlePointerDown = useCallback(
    (objectId: string) => (event: React.PointerEvent<HTMLButtonElement>) => {
      if (demoMode) return;
      const object = objectById(objectSet, objectId);
      if (!object) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointersRef.current.size === 2) {
        const [a, b] = [...pointersRef.current.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        pinchStartRef.current = { distance, zoom };
        return;
      }
      if (
        object.kind === 'reagent-bottle' ||
        object.kind === 'wash-bottle' ||
        object.kind === 'salt-container' ||
        object.kind === 'pipette'
      ) {
        dragRef.current = { id: objectId, pointerId: event.pointerId, moved: false };
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* capture is a progressive enhancement */
        }
      }
    },
    [demoMode, objectSet, zoom],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (demoMode) return;
      if (!pointersRef.current.has(event.pointerId)) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointersRef.current.size === 2 && pinchStartRef.current) {
        const [a, b] = [...pointersRef.current.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const ratio = distance / Math.max(1, pinchStartRef.current.distance);
        applyZoom(pinchStartRef.current.zoom * ratio);
        return;
      }
      if (dragRef.current && dragRef.current.pointerId === event.pointerId) {
        dragRef.current.moved = true;
      }
    },
    [applyZoom, demoMode],
  );

  const handlePointerUp = useCallback(
    (objectId: string) => (event: React.PointerEvent<HTMLButtonElement>) => {
      pointersRef.current.delete(event.pointerId);
      if (pointersRef.current.size < 2) pinchStartRef.current = null;
      const drag = dragRef.current;
      dragRef.current = null;
      if (demoMode || !drag || drag.pointerId !== event.pointerId) return;
      if (!drag.moved) return;
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const targetEl = element?.closest('[data-lt-object]') as HTMLElement | null;
      const targetId = targetEl?.getAttribute('data-lt-object') ?? null;
      if (targetId && targetId !== objectId) {
        /* Drag resolves through the same verb function as tap. */
        activate(objectId);
        onActivate(targetId);
      }
    },
    [activate, demoMode, onActivate],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        setCarryLoupeId(null);
        if (carryId) {
          onActivate(carryId);
          return;
        }
        if (isFullscreen) exitFullscreen();
      }
    },
    [carryId, exitFullscreen, isFullscreen, onActivate],
  );

  /** Arrow keys rove focus across the bench in layout order (Enter resolves the pair). */
  const handleObjectKeyDown = useCallback(
    (objectId: string) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const step =
        event.key === 'ArrowRight' || event.key === 'ArrowDown'
          ? 1
          : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
            ? -1
            : 0;
      if (step === 0) return;
      event.preventDefault();
      const ids = layout.placements.map((placement) => placement.id);
      const index = ids.indexOf(objectId);
      if (index < 0) return;
      const nextId = ids[(index + step + ids.length) % ids.length];
      const next = document.getElementById('lt-obj-' + nextId);
      if (next instanceof HTMLElement) next.focus();
    },
    [layout.placements],
  );

  /* Panning the zoomed tabletop: drag the desk background (never an object button). */
  const panStartRef = useRef<{ pointerId: number; x: number; y: number; pan: { x: number; y: number } } | null>(
    null,
  );

  const handleStagePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (demoMode || zoom <= ZOOM_LEVELS[0]) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-lt-object]')) return;
      panStartRef.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        pan,
      };
    },
    [demoMode, pan, zoom],
  );

  const handleStagePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const start = panStartRef.current;
      if (!start || start.pointerId !== event.pointerId) return;
      setPan(
        clampPan(
          {
            x: start.pan.x + (event.clientX - start.x),
            y: start.pan.y + (event.clientY - start.y),
          },
          zoom,
          layout.stageWidth,
          layout.stageHeight,
        ),
      );
    },
    [layout.stageHeight, layout.stageWidth, zoom],
  );

  const handleStagePointerUp = useCallback(() => {
    panStartRef.current = null;
  }, []);

  const toolbar = useMemo(() => {
    if (!carried) return [] as TableVerbId[];
    const verbs = singleTargetVerbs(carried);
    if (carried.kind === 'burner') return ['heat'] as TableVerbId[];
    if (carried.kind === 'glass-rod') return ['stir', 'dip'] as TableVerbId[];
    return verbs;
  }, [carried]);

  const handleToolbarVerb = useCallback(
    (verb: TableVerbId) => {
      if (!carried) return;
      if (verb === 'heat' || verb === 'stir' || verb === 'dip') {
        const target = lastVesselRef.current ?? 'tube-1';
        onVerb(verb, carried.id, target);
        return;
      }
      onVerb(verb, carried.id, null);
    },
    [carried, onVerb],
  );

  const captionVisible = Boolean(outcome) && outcomeAllowed;
  const quipShowing = Boolean(quip) && quipNonce > dismissedQuipNonce;

  return (
    <div
      id="lt-scene"
      data-lt-scene="true"
      ref={sceneRef}
      onKeyDown={handleKeyDown}
      className={
        'flex flex-col ' +
        (isFullscreen
          ? 'fixed inset-0 z-50 gap-3 overflow-y-auto bg-canvas p-3 sm:p-4 '
          : 'relative gap-2.5 ') +
        (demoMode ? 'pointer-events-none select-none' : '')
      }
    >
      {/* Stage rail: labels only — a progress strip, never advice */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ol id="lt-stage-rail" aria-label="Analysis stage" className="flex flex-wrap items-center gap-1.5">
          {stageOrder.map((stage, index) => {
            const currentIndex = Math.max(0, stageOrder.indexOf(stageCurrent));
            const done = index < currentIndex;
            const current = index === currentIndex;
            return (
              <li key={stage}>
                <span
                  aria-current={current ? 'step' : undefined}
                  className={
                    'inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 font-display text-xs font-semibold leading-5 ' +
                    (current
                      ? 'border-rim bg-mango text-[#1A1412]'
                      : done
                        ? 'border-rim bg-palm text-[#1A1412]'
                        : 'border-line bg-card text-ink-2')
                  }
                >
                  <span className="mono-num font-bold" aria-hidden="true">
                    {done ? '✓' : index + 1}
                  </span>
                  {stageLabels[stage] ?? stage}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="lt-zoom-out"
            type="button"
            aria-label="Zoom out of the tabletop"
            onClick={() => handleZoomStep(-1)}
            disabled={zoom <= ZOOM_LEVELS[0]}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-btn border-[2.5px] border-rim bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px] disabled:opacity-50"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="mono-num text-xs font-bold text-ink-2" aria-live="off">
            {zoom.toFixed(2)}×
          </span>
          <button
            id="lt-zoom-in"
            type="button"
            aria-label="Zoom in on the tabletop"
            onClick={() => handleZoomStep(1)}
            disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-btn border-[2.5px] border-rim bg-card text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          {insideStage ? null : (
            <button
              id="lt-fullscreen-btn"
              type="button"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Open the lab table fullscreen'}
              aria-pressed={isFullscreen}
              onClick={handleFullscreen}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-btn border-[2.5px] border-rim bg-card px-3 font-display text-xs font-semibold leading-none text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Held-item dock directly above the stage so actions surface in place */}
      {dockSurface === 'tray' && carried ? (
        <section
          id="lt-tray"
          aria-label="In hand"
          className="flex flex-col gap-2 rounded-card border-[2.5px] border-rim bg-mango px-3 py-2 text-[#1A1412] shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <p id="lt-tray-label" className="whitespace-normal break-words font-display text-sm font-bold leading-snug">
                In hand: {carried.label}
              </p>
              <p id="lt-tray-hint" className="whitespace-normal text-xs font-semibold leading-snug">
                {carryGuidanceFor(carried.kind)}
              </p>
            </div>
            <button
              id="lt-tray-putback"
              type="button"
              onClick={() => onActivate(carried.id)}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-normal rounded-btn border-[2.5px] border-rim bg-card px-3 font-display text-xs font-semibold leading-snug text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]"
            >
              Put back
            </button>
          </div>
          {validTargets.length > 0 ? (
            <div
              id="lt-tray-targets"
              className="flex flex-wrap items-center gap-1.5 border-t-2 border-[#1A1412] pt-2"
            >
              <span className="font-display text-xs font-bold leading-snug">Use on:</span>
              {validTargets.map((target) => (
                <button
                  key={target.id}
                  id={'lt-tray-target-' + target.id}
                  type="button"
                  aria-label={'Use ' + carried.label + ' on ' + target.label}
                  onClick={() => onActivate(target.id)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center whitespace-normal rounded-btn border-[2.5px] border-rim bg-card px-3 font-display text-xs font-semibold leading-snug text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]"
                >
                  {target.label}
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : dockSurface === 'idle-prompt' ? (
        <p
          id="lt-idle-prompt"
          className="w-full rounded-card border-[2.5px] border-rim bg-elevated px-3 py-2 text-center text-xs font-semibold leading-snug text-ink-2 shadow-[0_2px_0_var(--shadow-ink)]"
        >
          {IDLE_PROMPT_TEXT}
        </p>
      ) : null}

      {/* The tilted desk stage */}
      <div
        className="relative overflow-hidden rounded-card border-[2.5px] border-rim bg-canvas shadow-[0_5px_0_var(--shadow-ink)]"
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
      >
        <div
          data-lt-camera="true"
          className="origin-center"
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`,
            transition: cameraTransition,
          }}
        >
          <div
            className="origin-center"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            <svg
              viewBox={`0 0 ${TABLE_VIEWBOX.width} ${viewBoxHeight}`}
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Lab table with reagent shelf and bench apparatus"
            >
              <TableBackdrop anchors={anchors} />
              {layout.placements.map((placement) => {
                const object = objectById(objectSet, placement.id);
                if (!object) return null;
                return (
                  <TableObjectArt
                    key={placement.id}
                    object={object}
                    x={placement.x}
                    y={placement.y}
                    size={placement.size}
                    artScale={placement.artScale}
                    highlight={carryId === placement.id || focusObjectId === placement.id}
                    held={carryId === placement.id}
                    isValidTarget={Boolean(carryId) && validTargetIds.has(placement.id)}
                    demoted={
                      Boolean(carryId) &&
                      carryId !== placement.id &&
                      !validTargetIds.has(placement.id)
                    }
                  />
                );
              })}
              {lastBeat && lastBeat.verb === 'pour' && pourStream && releasedBeat !== lastBeat ? (
                <g data-lt-beat-juice="pour" aria-hidden="true" pointerEvents="none">
                  <path
                    d={pourStream.path}
                    fill="none"
                    stroke={T.accent}
                    strokeWidth={POUR_STREAM_STROKE}
                    strokeLinecap="round"
                    strokeDasharray={reducedMotion ? undefined : pourStream.length}
                  >
                    {reducedMotion ? null : (
                      <animate
                        attributeName="stroke-dashoffset"
                        from={pourStream.length}
                        to="0"
                        dur={POUR_STREAM_DRAW_MS + 'ms'}
                        fill="freeze"
                      />
                    )}
                  </path>
                  <path
                    d={pourStream.path}
                    fill="none"
                    stroke={T.liquidPale}
                    strokeWidth={POUR_STREAM_HIGHLIGHT}
                    strokeLinecap="round"
                    strokeDasharray={reducedMotion ? undefined : pourStream.length}
                    opacity={0.8}
                  >
                    {reducedMotion ? null : (
                      <animate
                        attributeName="stroke-dashoffset"
                        from={pourStream.length}
                        to="0"
                        dur={POUR_STREAM_DRAW_MS + 'ms'}
                        fill="freeze"
                      />
                    )}
                  </path>
                  {pourStream.droplets.slice(0, POUR_STREAM_DROPLETS).map((drop, index) => (
                    <circle
                      key={index}
                      cx={drop.x}
                      cy={drop.y}
                      r={drop.r}
                      fill={T.liquidGold}
                      opacity={reducedMotion ? 1 : 0}
                    >
                      {reducedMotion ? null : (
                        <animate
                          attributeName="opacity"
                          values="0;1;0"
                          keyTimes="0;0.6;1"
                          dur={POUR_STREAM_TOTAL_MS + 'ms'}
                          fill="freeze"
                        />
                      )}
                    </circle>
                  ))}
                </g>
              ) : null}
            </svg>

            {/* DOM hit layer: every object is a real button in tab order */}
            <div className="absolute inset-0">
              {layout.placements.map((placement) => {
                const object = objectById(objectSet, placement.id);
                if (!object) return null;
                const left = (placement.x / TABLE_VIEWBOX.width) * 100;
                const top = (placement.y / viewBoxHeight) * 100;
                const width = (placement.size / TABLE_VIEWBOX.width) * 100;
                const height = (placement.size / viewBoxHeight) * 100;
                return (
                  <button
                    key={placement.id}
                    id={'lt-obj-' + placement.id}
                    type="button"
                    data-lt-object={placement.id}
                    aria-label={object.label}
                    aria-pressed={carryId === placement.id}
                    disabled={demoMode}
                    onClick={() => activate(placement.id)}
                    onKeyDown={handleObjectKeyDown(placement.id)}
                    onPointerDown={handlePointerDown(placement.id)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp(placement.id)}
                    onFocus={() => setCarryLoupeId(placement.id)}
                    className="absolute rounded-[10px] border-2 border-transparent bg-transparent transition-transform active:scale-[0.97]"
                    style={{
                      left: `${left}%`,
                      top: `${top}%`,
                      width: `${width}%`,
                      height: `${height}%`,
                      minWidth: '44px',
                      minHeight: '44px',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Outcome caption, quip, loupe */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-2">
          {captionVisible && outcome ? (
            <p
              id="lt-outcome-caption"
              role="status"
              className="flex max-w-xl items-start gap-2 rounded-btn border-[2.5px] border-rim bg-card px-3 py-2 text-xs font-bold leading-relaxed text-ink shadow-[0_3px_0_var(--shadow-ink)]"
            >
              <OutcomeGlyph glyph={outcome.glyph} size={44} />
              <span className="min-w-0">{outcome.caption}</span>
            </p>
          ) : null}

          {quipShowing && quip ? (
            <span
              id="lt-quip"
              aria-hidden="true"
              role="presentation"
              onClick={() => setDismissedQuipNonce(quipNonce)}
              className="inline-block max-w-xs cursor-pointer whitespace-normal rounded-full border-2 border-rim bg-elevated px-3 py-1.5 text-left text-xs font-semibold italic leading-snug text-ink shadow-[0_2px_0_var(--shadow-ink)]"
            >
              {quip}
            </span>
          ) : null}
        </div>

        {loupeId && loupePlacement && loupeAllowed ? (
          <figure
            id="lt-loupe"
            className="m-0 inline-flex flex-col items-center gap-1.5 rounded-card border-[2.5px] border-rim bg-elevated p-2 shadow-[0_3px_0_var(--shadow-ink)]"
          >
            {optical && loupeObject ? (
              <>
                <svg
                  width={148}
                  height={148}
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={
                    examMode
                      ? 'Magnified view of the instrument scale'
                      : demoMode
                        ? 'Magnified view of the object on the bench'
                        : 'Magnified view of the object in hand'
                  }
                  className="rounded-full border-[3px] border-rim"
                >
                  <rect x="0" y="0" width="100" height="100" fill={T.elevated} />
                  {loupeObject.kind === 'thermometer' ? (
                    <ThermometerGauge object={loupeObject} showReadout />
                  ) : (
                    <BuretteGauge object={loupeObject} showReadout={!examMode} />
                  )}
                </svg>
                <figcaption className="mono-num text-[11px] font-bold text-ink-2">Magnified scale</figcaption>
              </>
            ) : (
              <>
                <svg
                  width={148}
                  height={148}
                  viewBox={`${loupePlacement.x} ${loupePlacement.y} ${loupePlacement.size} ${loupePlacement.size}`}
                  role="img"
                  aria-label={demoMode ? 'Magnified view of the object on the bench' : 'Magnified view of the object in hand'}
                  className="rounded-full border-[3px] border-rim"
                >
                  <rect
                    x={loupePlacement.x}
                    y={loupePlacement.y}
                    width={loupePlacement.size}
                    height={loupePlacement.size}
                    fill={T.elevated}
                  />
                  {(() => {
                    const object = objectById(objectSet, loupeId);
                    if (!object) return null;
                    return (
                      <TableObjectArt
                        object={object}
                        x={loupePlacement.x}
                        y={loupePlacement.y}
                        size={loupePlacement.size}
                        artScale={1}
                        highlight={false}
                      />
                    );
                  })()}
                </svg>
                <figcaption className="mono-num text-[11px] font-bold text-ink-2">2.5× loupe</figcaption>
              </>
            )}
          </figure>
        ) : null}
      </div>

      {/* Single-target verb toolbar (keyboard + tap reachable) */}
      {toolbar.length > 0 ? (
        <div id="lt-verb-toolbar" className="flex flex-wrap items-center gap-1.5">
          {toolbar.map((verb) => (
            <button
              key={verb}
              id={'lt-verb-' + verb}
              type="button"
              aria-label={
                verb === 'cap'
                  ? carried?.capped
                    ? 'Uncap the object in hand'
                    : 'Cap the object in hand'
                  : verb + ' the object in hand'
              }
              onClick={() => handleToolbarVerb(verb)}
              className="inline-flex min-h-11 items-center rounded-full border-[2.5px] border-rim bg-card px-3 font-display text-xs font-semibold leading-none text-ink shadow-[0_3px_0_var(--shadow-ink)] transition-transform active:translate-y-[2px]"
            >
              {verb === 'cap'
                ? carried?.capped
                  ? 'Uncap'
                  : 'Cap'
                : verb.charAt(0).toUpperCase() + verb.slice(1)}
            </button>
          ))}
        </div>
      ) : null}

      {/* Shelf legend: horizontally scrollable, always legible, labels >= 12 px */}
      <div
        id="lt-shelf-legend"
        className="scrollbar-thin flex snap-x items-center gap-1.5 overflow-x-auto rounded-card border-[2.5px] border-rim bg-elevated px-2 py-2 shadow-[0_3px_0_var(--shadow-ink)]"
        aria-label="Reagent shelf"
      >
        {shelfLegend.map((bottle) => (
          <button
            key={bottle.id}
            id={'lt-legend-' + bottle.id}
            type="button"
            aria-label={bottle.label}
            aria-pressed={carryId === bottle.id}
            disabled={demoMode}
            onClick={() => activate(bottle.id)}
            className={
              'inline-flex min-h-11 shrink-0 snap-start items-center whitespace-normal rounded-full border-2 px-3 py-1 text-xs font-semibold leading-snug ' +
              (carryId === bottle.id
                ? 'border-rim bg-mango text-[#1A1412]'
                : 'border-line bg-card text-ink')
            }
          >
            {bottle.label}
          </button>
        ))}
      </div>
    </div>
  );
}
