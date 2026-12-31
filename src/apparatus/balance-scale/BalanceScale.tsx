import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { createObservationId } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PunchText } from '@/components/mascot/CoachBar';
import { useCoachEngine, type CoachEngineController } from '@/components/mascot/useCoachEngine';
import type { ApparatusContract, ObservationRecord } from '@/types';
import { formatAttemptId } from '@/utils/seededRandom';
import { playSfx } from '@/utils/sfx';
import { BalanceScaleSvg } from './BalanceScaleSvg';
import { ReadingForm } from './ReadingForm';
import type { BalanceDemoFrame } from './balanceScaleCoachSteps';
import { getBalanceScalePreset, type BalanceScalePreset } from './balanceScalePresets';
import {
  BS_LC_DIV,
  BS_MASS_TOL_G,
  BS_SCALE_MAX_DIV,
  BS_REST_TOL_DIV,
  BS_TRIAL_COUNT,
  BS_WEIGHT_BOX,
  balanceArrangementOrder,
  balanceExtremesDiv,
  balanceRestDiv,
  balanceTrueRestDiv,
  composeBoxMass,
  computeBalanceZeroDiv,
  generateBalanceSpec,
  gradeBalanceAttempt,
  isBracketingPair,
  parseDivInput,
  parseMassInput,
  pickBalanceViva,
  type BalanceAttemptRow,
  type BalanceFormulaChecks,
  type BalanceGradeResult,
  type BalanceRowTruth,
} from './engine';

const COACH_HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';

const EMPTY_FORMULAS: BalanceFormulaChecks = {
  massAtBalance: false,
  restPositionMean: false,
  zeroRestPrinciple: false,
  comparatorPrinciple: false,
};

/** Centigram lookup for the 16-chip box (exact integer sums, never float noise). */
const BOX_CENTIS: Readonly<Record<string, number>> = Object.fromEntries(
  BS_WEIGHT_BOX.map((chip) => [chip.id, Math.round(chip.grams * 100)]),
);

interface ReleaseEntry {
  panMassG: number;
  restDiv: number;
  pegged: boolean;
}

interface ReleaseDisplay {
  restDiv: number;
  leftDiv: number;
  rightDiv: number;
  pegged: boolean;
}

interface TrackedBalanceRow {
  recordId: string;
  trialSlot: number;
  panMassRaw: string;
  restLeftRaw: string;
  restRightRaw: string;
  truth: BalanceRowTruth;
}

function formatSignedDiv(div: number): string {
  if (!Number.isFinite(div)) return '0.0 div';
  const rounded = Math.round(div * 10) / 10;
  if (rounded === 0) return '0.0 div';
  return (rounded > 0 ? '+' : '−') + Math.abs(rounded).toFixed(1) + ' div';
}

function buildBalanceRecord(
  labId: string,
  trial: number,
  values: ObservationRecord['values'],
): ObservationRecord {
  const timestamp = Date.now();
  return {
    id: createObservationId(labId + '-bs', trial, timestamp),
    labId,
    timestamp,
    values,
  };
}

/** Sorts a captured release pair by mass into the row truth (missing releases stay non-bracketing). */
function buildTruthFromPair(pair: readonly ReleaseEntry[]): BalanceRowTruth {
  if (pair.length === 0) {
    return {
      smallerMassG: NaN,
      largerMassG: NaN,
      restSmallerDiv: NaN,
      restLargerDiv: NaN,
      pegged: false,
    };
  }
  if (pair.length === 1) {
    const only = pair[0] as ReleaseEntry;
    return {
      smallerMassG: only.panMassG,
      largerMassG: only.panMassG,
      restSmallerDiv: only.restDiv,
      restLargerDiv: only.restDiv,
      pegged: only.pegged,
    };
  }
  const sorted = [...pair].sort((a, b) => a.panMassG - b.panMassG);
  const small = sorted[0] as ReleaseEntry;
  const large = sorted[sorted.length - 1] as ReleaseEntry;
  return {
    smallerMassG: small.panMassG,
    largerMassG: large.panMassG,
    restSmallerDiv: small.restDiv,
    restLargerDiv: large.restDiv,
    pegged: small.pegged || large.pegged,
  };
}

/** Shared inline micro-step coach strip (hidden strictly in Exam Test and Watch How). */
function CoachStrip({ coach }: { coach: CoachEngineController }) {
  return (
    <div className="rounded-card border-[2.5px] border-rim bg-elevated px-3.5 py-3 shadow-[0_3px_0_var(--shadow-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="mango">{coach.view.badge}</Badge>
          {coach.view.total > 0 ? (
            <span className="mono-num text-xs font-bold text-ink-3">
              Step {coach.view.stepNumber} / {coach.view.total}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            sfx={false}
            disabled={!coach.view.canGoBack}
            onClick={() => {
              playSfx('whoosh-snap');
              coach.back();
            }}
            aria-label="Previous coach step"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            sfx={false}
            disabled={!coach.view.canAdvance || coach.view.stepNumber >= coach.view.total}
            onClick={() => {
              playSfx('whoosh-snap');
              coach.next();
            }}
            aria-label="Next coach step"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          {coach.view.clueCount > 0 ? (
            <Button
              variant={coach.view.showClue ? 'mango' : 'soft'}
              size="sm"
              sfx={false}
              onClick={() => coach.escalateClue()}
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              Clue
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-sm font-bold leading-relaxed text-ink">
        <PunchText text={coach.view.text} />
      </p>
      {coach.view.showClue && coach.view.clueText ? (
        <p className="mt-2 rounded-btn border-2 border-rim bg-mango/40 px-3 py-2 text-xs font-semibold leading-relaxed text-ink">
          {coach.view.clueText}
        </p>
      ) : null}
    </div>
  );
}

/* ========================================================================== */
/* COMMON BALANCE — mass of a given solid by the oscillation method            */
/* ========================================================================== */

function BalanceBench({
  preset,
  labId,
  mode,
  seed,
  imperfections,
  sessionReadings,
  onRecordReading,
  onSubmitAttempt,
  onCoachEvent,
  onActionEvent,
  onAutoDemoStateChange,
  demoStepIndex = 0,
}: ApparatusContract & { preset: BalanceScalePreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateBalanceSpec(seed, mode), [seed, mode]);
  const trueZeroDiv = useMemo(
    () => computeBalanceZeroDiv(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const vivaPrompt = useMemo(
    () => pickBalanceViva(seed, mode, spec.trueMassG),
    [seed, mode, spec.trueMassG],
  );
  const arrangementOrder = useMemo(() => balanceArrangementOrder(seed), [seed]);
  const demoFrames = preset.demoFrames as readonly BalanceDemoFrame[];

  const [zeroInput, setZeroInput] = useState('');
  const [zeroChecked, setZeroChecked] = useState(false);
  const [setupFeedback, setSetupFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [formulaChecks, setFormulaChecks] = useState<BalanceFormulaChecks>(EMPTY_FORMULAS);
  const [activeTrial, setActiveTrial] = useState(1);
  const [trialTouched, setTrialTouched] = useState(false);
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [releases, setReleases] = useState<Record<number, ReleaseEntry[]>>({});
  const [lastRelease, setLastRelease] = useState<ReleaseDisplay | null>(null);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(
    null,
  );
  const [loggedEntries, setLoggedEntries] = useState<TrackedBalanceRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<BalanceGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by the workspace: the bench state is derived from demoStepIndex
  // during render (no internal timer, no effect-setState), so Prev / Next / Play move the bench.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const demoDisplay = useMemo<ReleaseDisplay | null>(() => {
    if (demoFrame.frameKind === 'weighing') {
      const trueRest = balanceTrueRestDiv(demoFrame.panMassG, spec.trueMassG, 0);
      const restDiv = balanceRestDiv(demoFrame.panMassG, spec.trueMassG, 0);
      const extremes = balanceExtremesDiv(restDiv);
      return {
        restDiv,
        leftDiv: extremes.leftDiv,
        rightDiv: extremes.rightDiv,
        pegged: Math.abs(trueRest) > BS_SCALE_MAX_DIV - BS_LC_DIV,
      };
    }
    if (demoFrame.frameKind === 'zero') {
      const extremes = balanceExtremesDiv(0);
      return { restDiv: 0, leftDiv: extremes.leftDiv, rightDiv: extremes.rightDiv, pegged: false };
    }
    return null;
  }, [demoFrame, spec.trueMassG]);

  const demoPlacedIds = useMemo(() => {
    if (!isDemo) return [];
    if (demoFrame.frameKind !== 'weighing' || demoFrame.panMassG <= 0) return [];
    const chips = composeBoxMass(demoFrame.panMassG);
    return chips ? chips.map((chip) => chip.id) : [];
  }, [isDemo, demoFrame]);

  // Live bench state vs Watch How frame-derived state.
  const solidPlaced = zeroChecked || trialTouched || placedIds.length > 0;
  const effectiveTrial = isDemo ? (demoFrame.trialChip > 0 ? demoFrame.trialChip : 1) : activeTrial;
  const effectivePlacedIds = isDemo ? demoPlacedIds : placedIds;
  const effectiveSolidPlaced = isDemo ? demoFrame.frameKind !== 'zero' : solidPlaced;
  const effectiveRelease = isDemo ? demoDisplay : lastRelease;

  const placedChips = useMemo(
    () => BS_WEIGHT_BOX.filter((chip) => effectivePlacedIds.includes(chip.id)),
    [effectivePlacedIds],
  );

  const panMassCenti = useMemo(
    () => effectivePlacedIds.reduce((sum, id) => sum + (BOX_CENTIS[id] ?? 0), 0),
    [effectivePlacedIds],
  );
  const panMassG = panMassCenti / 100;

  // Keep grading entries synced if the student deletes or clears rows in the Observations tab.
  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

  // Report the Watch How frame (index, total, caption) so AutoDemoBar + CoachBar stay in sync.
  useEffect(() => {
    if (!isDemo) return;
    onAutoDemoStateChange?.({
      stepIndex: clampedDemoIndex,
      totalSteps: demoFrames.length,
      caption: demoFrame.caption,
      finished: clampedDemoIndex >= demoFrames.length - 1,
    });
  }, [isDemo, clampedDemoIndex, demoFrame, demoFrames.length, onAutoDemoStateChange]);

  const prevDemoStepRef = useRef(clampedDemoIndex);
  useEffect(() => {
    if (!isDemo) return;
    if (prevDemoStepRef.current === clampedDemoIndex) return;
    prevDemoStepRef.current = clampedDemoIndex;
    playSfx('whoosh-snap');
    onActionEvent('auto_demo_step');
  }, [isDemo, clampedDemoIndex, onActionEvent]);

  // Guided-only parsed previews from the student's own typed cells. The rest position and the
  // interpolation are NEVER computed by the app — that arithmetic is the exam task.
  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const parsedMass = parseMassInput(logValues.pan_mass ?? '');
    const parsedLeft = parseDivInput(logValues.rest_left ?? '');
    const parsedRight = parseDivInput(logValues.rest_right ?? '');
    if (parsedMass !== null) pills.push('Mass in pan = ' + Number(parsedMass.toPrecision(6)) + ' g');
    if (parsedLeft !== null) pills.push('Rest (smaller mass) = ' + formatSignedDiv(parsedLeft));
    if (parsedRight !== null) pills.push('Rest (larger mass) = ' + formatSignedDiv(parsedRight));
    return pills;
  }, [logValues]);

  const signalSetupIfReady = (nextZeroChecked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextZeroChecked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const handleSaveZero = () => {
    if (isDemo) return;
    const entered = parseDivInput(zeroInput);
    if (isExam) {
      // Exam Test: save silently for grading, never leak the resting position.
      setZeroChecked(true);
      playSfx('tactile-clack');
      setSetupFeedback({ tone: 'ok', text: 'Zero saved for this attempt.' });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setSetupFeedback({
        tone: 'bad',
        text: 'Type the resting position in divisions, like 0 or 0.0 div.',
      });
      return;
    }
    if (Math.abs(entered - trueZeroDiv) <= BS_REST_TOL_DIV + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setSetupFeedback({
        tone: 'ok',
        text: 'Unloaded-beam rest position (' + formatSignedDiv(trueZeroDiv) + ') confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake(
      'wrong_reading',
      'Release the unloaded beam and take the mean of its two turning points.',
    );
    setSetupFeedback({
      tone: 'bad',
      text: 'Not quite — release the unloaded beam, read its two turning points on the scale and enter their mean.',
    });
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === preset.arrangementOptions.correctId;
    setArrangementVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupIfReady(zeroChecked, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_arrangement');
      setSetupFeedback({
        tone: 'bad',
        text: 'Not that one — the given solid sits in the LEFT pan, the standard weights in the RIGHT pan, and the pointer rests at the centre of the scale.',
      });
    }
  };

  const selectTrial = (trial: number) => {
    const next = Math.min(BS_TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    const composed = target ? composeBoxMass(target.baseMassG) : null;
    setPlacedIds(composed ? composed.map((chip) => chip.id) : []);
    setReleases((prev) => ({ ...prev, [next]: [] }));
    setLastRelease(null);
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    setTrialTouched(true);
    selectTrial(trial);
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= BS_TRIAL_COUNT) return;
    selectTrial(activeTrial + 1);
  };

  const handleToggleWeight = (chipId: string) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setPlacedIds((prev) =>
      prev.includes(chipId) ? prev.filter((id) => id !== chipId) : [...prev, chipId],
    );
    setLastRelease(null);
  };

  const handleRelease = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    if (!solidPlaced) {
      // Unloaded beam: the pointer swings symmetrically about the (dormant-zero) rest position.
      const restDiv = Math.round(trueZeroDiv * 10) / 10;
      const extremes = balanceExtremesDiv(restDiv);
      setLastRelease({
        restDiv,
        leftDiv: extremes.leftDiv,
        rightDiv: extremes.rightDiv,
        pegged: false,
      });
      return;
    }
    const trueRest = balanceTrueRestDiv(panMassG, spec.trueMassG, trueZeroDiv);
    const restDiv = balanceRestDiv(panMassG, spec.trueMassG, trueZeroDiv);
    const extremes = balanceExtremesDiv(restDiv);
    const display: ReleaseDisplay = {
      restDiv,
      leftDiv: extremes.leftDiv,
      rightDiv: extremes.rightDiv,
      pegged: Math.abs(trueRest) > BS_SCALE_MAX_DIV - BS_LC_DIV,
    };
    const entry: ReleaseEntry = { panMassG, restDiv, pegged: display.pegged };
    setReleases((prev) => {
      const existing = prev[activeTrial] ?? [];
      const next = existing.filter((item) => item.panMassG !== panMassG);
      next.push(entry);
      return { ...prev, [activeTrial]: next.slice(-2) };
    });
    setLastRelease(display);
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      massAtBalance: next.massAtBalance === true,
      restPositionMean: next.restPositionMean === true,
      zeroRestPrinciple: next.zeroRestPrinciple === true,
      comparatorPrinciple: next.comparatorPrinciple === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const panMassRaw = (logValues.pan_mass ?? '').trim();
    const restLeftRaw = (logValues.rest_left ?? '').trim();
    const restRightRaw = (logValues.rest_right ?? '').trim();
    const parsedMass = parseMassInput(panMassRaw);
    const parsedLeft = parseDivInput(restLeftRaw);
    const parsedRight = parseDivInput(restRightRaw);

    if (
      panMassRaw === '' ||
      restLeftRaw === '' ||
      restRightRaw === '' ||
      parsedMass === null ||
      parsedLeft === null ||
      parsedRight === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter the pan mass and both rest positions with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const truth = buildTruthFromPair(releases[trialSlot] ?? []);

    const record = buildBalanceRecord(labId, trial, {
      trial: trialSlot,
      pan_mass: panMassRaw,
      rest_left: restLeftRaw,
      rest_right: restRightRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedBalanceRow[] = [
      ...activeLoggedEntries,
      {
        recordId: record.id,
        trialSlot,
        panMassRaw,
        restLeftRaw,
        restRightRaw,
        truth,
      },
    ];
    setLoggedEntries(nextEntries);
    const uniqueCount = new Set(nextEntries.map((entry) => entry.trialSlot)).size;

    if (isExam) {
      playSfx('tactile-clack');
      setReadingFeedback({ tone: 'ok', text: 'Trial ' + trialSlot + ' logged.' });
      setLogValues({});
      advanceTrial();
      return;
    }

    // Guided Practice feedback against the captured release pair.
    const brackets =
      !truth.pegged &&
      truth.largerMassG > truth.smallerMassG &&
      isBracketingPair(truth.restSmallerDiv, truth.restLargerDiv);
    const massOk =
      Number.isFinite(truth.smallerMassG) &&
      Math.abs(parsedMass - truth.smallerMassG) <= BS_MASS_TOL_G + 1e-9;
    const restLeftOk =
      Number.isFinite(truth.restSmallerDiv) &&
      Math.abs(parsedLeft - truth.restSmallerDiv) <= BS_REST_TOL_DIV + 1e-9;
    const restRightOk =
      Number.isFinite(truth.restLargerDiv) &&
      Math.abs(parsedRight - truth.restLargerDiv) <= BS_REST_TOL_DIV + 1e-9;

    if (!brackets) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the captured pair does not bracket the mass — release the smaller mass (rest right of zero) and the larger mass (rest left of zero) so the rest flips sign.',
      });
    } else if (massOk && restLeftOk && restRightOk) {
      playSfx('ding-sparkle');
      coach.reportReadings(uniqueCount);
      setReadingFeedback({
        tone: 'ok',
        text:
          'Logged Trial ' +
          trialSlot +
          ' — the pair brackets the mass and both rests match within ±0.1 div. ' +
          uniqueCount +
          ' of 6 trial slots done!',
      });
    } else {
      playSfx('alla-thud');
      coach.reportMistake('wrong_reading');
      let text = 'Saved row, but the pan mass should be the smaller pan mass of the pair (±0.01 g).';
      if (!massOk) {
        text = 'Saved row, but the pan mass should be the smaller pan mass of the pair (±0.01 g).';
      } else if (!restLeftOk) {
        text = 'Saved row, but the smaller-mass rest should be read from your release to 0.1 div.';
      } else if (!restRightOk) {
        text = 'Saved row, but the larger-mass rest should be read from your release to 0.1 div.';
      }
      setReadingFeedback({ tone: 'bad', text });
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: BalanceAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      panMassRaw: entry.panMassRaw,
      restLeftRaw: entry.restLeftRaw,
      restRightRaw: entry.restRightRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeBalanceAttempt({
      spec,
      trueZeroDiv,
      formulaFlags: formulaChecks,
      arrangementVerified,
      enteredZeroDiv: parseDivInput(zeroInput),
      rows,
      truths,
      massResult: resultValues.mass ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const trialTruths = activeLoggedEntries
      .map((entry) => {
        const t = entry.truth;
        const w1 = Number.isFinite(t.smallerMassG) ? t.smallerMassG.toFixed(2) : '—';
        const r1 = Number.isFinite(t.restSmallerDiv) ? formatSignedDiv(t.restSmallerDiv) : '—';
        const w2 = Number.isFinite(t.largerMassG) ? t.largerMassG.toFixed(2) : '—';
        const r2 = Number.isFinite(t.restLargerDiv) ? formatSignedDiv(t.restLargerDiv) : '—';
        return 'T' + entry.trialSlot + ' W1=' + w1 + ' g R1=' + r1 + ' W2=' + w2 + ' g R2=' + r2;
      })
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError,
      notes: result.notes,
      meta: {
        readingsLogged: sessionReadings.length,
        trueMassG: spec.trueMassG,
        trueZeroDiv,
        trialTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;

  return (
    <div className="flex flex-col gap-4" data-bs-bench-apparatus="true">
      {/* Inline micro-step coach strip (hidden strictly in Exam Test and Watch How) */}
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      {/* Bench: procedural 2D SVG common balance + tactile controls */}
      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <span id="bs-scale-badge">
            <Badge tone="mango" mono>
              {preset.supplyBadge}
            </Badge>
          </span>
          <span
            id="bs-pan-total"
            className="mono-num rounded-full border-2 border-rim bg-elevated px-3 py-0.5 text-xs font-bold text-ink"
          >
            Pan total: {panMassG.toFixed(2)} g
          </span>
        </div>

        <div className={isDemo ? 'pointer-events-none select-none' : undefined}>
          <BalanceScaleSvg
            scaleSpec={preset.scaleSpec}
            examMode={isExam}
            disabled={isDemo}
            solidPlaced={effectiveSolidPlaced}
            placedChips={placedChips}
            pointerDiv={effectiveRelease ? effectiveRelease.restDiv : 0}
            extremes={
              effectiveRelease
                ? { leftDiv: effectiveRelease.leftDiv, rightDiv: effectiveRelease.rightDiv }
                : null
            }
          />
        </div>

        {/* Turning-point readouts: the instrument's own output, visible in ALL modes */}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {effectiveRelease ? (
            <>
              <span
                id="bs-extreme-left"
                className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
              >
                Left extreme: {formatSignedDiv(effectiveRelease.leftDiv)}
              </span>
              <span
                id="bs-extreme-right"
                className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
              >
                Right extreme: {formatSignedDiv(effectiveRelease.rightDiv)}
              </span>
            </>
          ) : (
            <span className="text-xs font-semibold text-ink-2">
              Release the beam to read its two turning points.
            </span>
          )}
        </div>

        {/* Release control */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <Button
            id="bs-release-btn"
            variant="primary"
            size="md"
            sfx={false}
            disabled={isDemo}
            onClick={handleRelease}
            className={'min-h-11 ' + (highlightTarget === 'bs-release-btn' ? COACH_HIGHLIGHT : '')}
          >
            Release the beam
          </Button>
          <span className="text-xs font-semibold text-ink-2">
            {effectiveSolidPlaced
              ? 'The beam is released with the body in the left pan and your weights in the right pan.'
              : 'The beam is unloaded — release it to adjust the rest position to zero.'}
          </span>
        </div>

        {/* Trial chips: examiner-given base masses, visible by design */}
        <div
          id="bs-trial-chips"
          role="group"
          aria-label="Trial chips"
          className={
            'mt-3 flex flex-wrap gap-2 rounded-btn ' +
            (highlightTarget === 'bs-trial-chips' ? COACH_HIGHLIGHT : '')
          }
        >
          {spec.chips.map((chip) => {
            const active = chip.chip === effectiveTrial;
            const done = loggedSlots.has(chip.chip);
            const label = 'Trial ' + chip.chip + ' · base ' + chip.baseMassG.toFixed(2) + ' g';
            return (
              <button
                key={chip.chip}
                type="button"
                aria-pressed={active}
                aria-label={label}
                disabled={isDemo}
                onClick={() => handleSelectTrial(chip.chip)}
                className={
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[2.5px] px-3.5 py-2 font-display text-[13px] font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-75 ' +
                  (active
                    ? 'border-rim bg-accent text-[color:var(--accent-on)] shadow-[0_3px_0_var(--shadow-ink)]'
                    : 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]')
                }
              >
                {done ? (
                  <span
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-rim bg-palm text-[#1A1412]"
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                ) : null}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Standard weight box: 16 chips, tap to place in / remove from the right pan */}
        <div
          id="bs-weight-chips"
          role="group"
          aria-label="Standard weight box"
          className={
            'mt-3 flex flex-wrap gap-1.5 border-t-2 border-line pt-3 ' +
            (highlightTarget === 'bs-weight-chips' ? COACH_HIGHLIGHT : '')
          }
        >
          {preset.weightBox.map((chip, index) => {
            const placed = effectivePlacedIds.includes(chip.id);
            const duplicates = preset.weightBox.filter((item) => item.label === chip.label).length;
            const ordinal =
              duplicates > 1
                ? ' (' +
                  (preset.weightBox.slice(0, index).filter((item) => item.label === chip.label).length + 1) +
                  ')'
                : '';
            const aria =
              (placed ? 'Remove the ' : 'Place the ') + chip.label + ' weight' + ordinal;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={placed}
                aria-label={aria}
                disabled={isDemo}
                onClick={() => handleToggleWeight(chip.id)}
                className={
                  'mono-num inline-flex min-h-11 items-center justify-center rounded-btn border-2 px-2.5 text-xs font-bold transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-75 ' +
                  (placed
                    ? 'border-rim bg-mango text-[#1A1412] shadow-[0_3px_0_var(--shadow-ink)]'
                    : 'border-rim bg-card text-ink hover:bg-elevated active:translate-y-[2px]')
                }
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Setup, arrangement verify, formula checks, reading logger, results, viva & submit */}
      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        zeroChecked={zeroChecked}
        zeroInput={zeroInput}
        onZeroInputChange={setZeroInput}
        onSaveZero={handleSaveZero}
        setupFeedback={setupFeedback}
        arrangementOrder={arrangementOrder}
        arrangementChoice={arrangementChoice}
        onSelectArrangement={handleSelectArrangement}
        formulaChecks={{ ...formulaChecks }}
        onFormulaChecksChange={handleFormulaChange}
        activeTrial={effectiveTrial}
        loggedSlots={loggedSlots}
        fieldValues={logValues}
        onFieldChange={handleFieldChange}
        onLogReading={handleLogReading}
        readingFeedback={readingFeedback}
        previewPills={previewPills}
        resultValues={resultValues}
        onResultChange={handleResultChange}
        vivaPrompt={vivaPrompt}
        vivaSelectedIndex={vivaSelectedIndex}
        onVivaSelect={setVivaSelectedIndex}
        onSubmitAttempt={handleSubmitAttempt}
        highlightSubmit={!isExam && loggedSlots.size >= BS_TRIAL_COUNT}
      />

      {/* Post-submit true answer reveal (strictly hidden until Submit Attempt!) */}
      {submittedResult ? (
        <section
          id="bs-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">
            True mass M ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.trueMassG.toFixed(3)} g
            </strong>
            {' · '}sensitivity{' '}
            <strong className="mono-num text-ink">1 div per 10 mg</strong>
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {submittedResult.rowResults.map((verdict, index) => {
              const entry = activeLoggedEntries[index];
              const truth = entry?.truth;
              const truthText =
                truth && Number.isFinite(truth.smallerMassG)
                  ? ' · truth W₁ = ' +
                    truth.smallerMassG.toFixed(2) +
                    ' g at ' +
                    formatSignedDiv(truth.restSmallerDiv) +
                    (Number.isFinite(truth.largerMassG)
                      ? ', W₂ = ' +
                        truth.largerMassG.toFixed(2) +
                        ' g at ' +
                        formatSignedDiv(truth.restLargerDiv)
                      : '')
                  : '';
              return (
                <li
                  key={'verdict-' + index}
                  className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink"
                >
                  Trial {verdict.trialSlot}:{' '}
                  {verdict.ok
                    ? 'OK'
                    : verdict.reused
                      ? 'chip reused'
                      : !verdict.bracketingOk
                        ? 'pair did not bracket'
                        : 'check cells'}
                  {entry && !verdict.reused ? truthText : ''}
                </li>
              );
            })}
          </ul>
          <p className="mt-2.5 border-t border-line pt-2 text-xs font-semibold text-ink-2">
            <strong className="text-ink">Viva:</strong> {vivaPrompt.explanation}
          </p>
        </section>
      ) : null}
    </div>
  );
}

/**
 * Keyed wrapper so switching mode, seed, or hitting New Attempt resets every piece of state atomically.
 */
export function BalanceScale(props: ApparatusContract) {
  const preset = getBalanceScalePreset(props.labId);
  return (
    <BalanceBench
      key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}
      {...props}
      preset={preset}
    />
  );
}

export default BalanceScale;
