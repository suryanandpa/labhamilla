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
import {
  BalanceScaleSvg,
  type ForceBoardScene,
  type MomentBarScene,
} from './BalanceScaleSvg';
import { ReadingForm } from './ReadingForm';
import type { BalanceDemoFrame } from './balanceScaleCoachSteps';
import { getBalanceScalePreset, type BalanceScalePreset } from './balanceScalePresets';
import type { ParallelogramPreset } from './parallelogramLawLab';
import type { MomentBarPreset } from './momentBarLab';
import {
  BS_LC_DIV,
  BS_MASS_TOL_G,
  BS_SCALE_MAX_DIV,
  BS_REST_TOL_DIV,
  BS_TRIAL_COUNT,
  BS_WEIGHT_BOX,
  MOM_CG_CM,
  MOM_DIST_TOL_CM,
  MOM_MASS_TOL_G,
  MOM_TRIAL_COUNT,
  MOM_W_TOL_G,
  MOM_ZERO_TOL_CM,
  PLG_PQ_TOL_GWT,
  PLG_RCALC_TOL_GWT,
  PLG_THETA_TOL_DEG,
  PLG_TRIAL_COUNT,
  PLG_W_TOL_GWT,
  balanceArrangementOrder,
  balanceExtremesDiv,
  balanceRestDiv,
  balanceTrueRestDiv,
  composeBoxMass,
  computeBalanceZeroDiv,
  computeMomentZeroCm,
  generateBalanceSpec,
  generateMomentSpec,
  generateParallelogramSpec,
  gradeBalanceAttempt,
  gradeMomentAttempt,
  gradeParallelogramAttempt,
  isBracketingPair,
  momentArrangementOrder,
  momentNetGcm,
  parallelogramArrangementOrder,
  parallelogramRealizable,
  parallelogramResultantGwt,
  parallelogramThetaDeg,
  parseCmInput,
  parseDegreeInput,
  parseDivInput,
  parseGWtInput,
  parseMassInput,
  pickBalanceViva,
  pickMomentViva,
  pickParallelogramViva,
  type BalanceAttemptRow,
  type BalanceFormulaChecks,
  type BalanceGradeResult,
  type BalanceRowTruth,
  type MomentAttemptRow,
  type MomentFormulaChecks,
  type MomentGradeResult,
  type MomentRowTruth,
  type ParallelogramAttemptRow,
  type ParallelogramFormulaChecks,
  type ParallelogramGradeResult,
  type ParallelogramRowTruth,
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
  const [setupFeedback, setSetupFeedback] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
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
  const [readingFeedback, setReadingFeedback] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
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
    if (zeroInput.trim() === '') {
      setSetupFeedback({
        tone: 'info',
        text: 'Type the resting position in divisions first — release the unloaded beam and read its two turning points.',
      });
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

/* ========================================================================== */
/* PARALLELOGRAM LAW — vertical force board preset (phy-a-03)                  */
/* ========================================================================== */

const PLG_DEG = Math.PI / 180;

interface PlgCapture {
  pGwt: number;
  qGwt: number;
  thetaDeg: number;
  alphaDeg: number;
  betaDeg: number;
  steady: boolean;
}

interface TrackedPlgRow {
  recordId: string;
  trialSlot: number;
  pRaw: string;
  qRaw: string;
  thetaRaw: string;
  rCalcRaw: string;
  wObsRaw: string;
  truth: ParallelogramRowTruth;
}

interface PlgDemoDerived {
  trial: number;
  pIds: readonly string[];
  qIds: readonly string[];
  capture: PlgCapture | null;
  marked: boolean;
}

const EMPTY_PL_FORMULAS: ParallelogramFormulaChecks = {
  resultantFormula: false,
  equilibriumIdentity: false,
  parallelogramDiagonal: false,
  ringEquilibrium: false,
};

function boxMassGrams(ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + (BOX_CENTIS[id] ?? 0), 0) / 100;
}

function plgAngles(
  pGwt: number,
  qGwt: number,
  thetaDeg: number,
): { alphaDeg: number; betaDeg: number } {
  const sinT = Math.sin(thetaDeg * PLG_DEG);
  const cosT = Math.cos(thetaDeg * PLG_DEG);
  const alpha = (Math.atan2(qGwt * sinT, pGwt + qGwt * cosT) * 180) / Math.PI;
  const alphaDeg = Math.round(alpha * 10) / 10;
  const betaDeg = Math.round((thetaDeg - alpha) * 10) / 10;
  return { alphaDeg, betaDeg };
}

function plgCaptureFrom(pGwt: number, qGwt: number, thetaDeg: number): PlgCapture {
  const angles = plgAngles(pGwt, qGwt, thetaDeg);
  return {
    pGwt,
    qGwt,
    thetaDeg,
    alphaDeg: angles.alphaDeg,
    betaDeg: angles.betaDeg,
    steady: true,
  };
}

function ForceBoardBench({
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
}: ApparatusContract & { preset: ParallelogramPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateParallelogramSpec(seed, mode), [seed, mode]);
  const vivaPrompt = useMemo(
    () => pickParallelogramViva(seed, mode, spec.trueWeightGwt),
    [seed, mode, spec.trueWeightGwt],
  );
  const arrangementOrder = useMemo(() => parallelogramArrangementOrder(seed), [seed]);
  const demoFrames = preset.demoFrames;

  const [activeTrial, setActiveTrial] = useState(1);
  const [pIds, setPIds] = useState<readonly string[]>([]);
  const [qIds, setQIds] = useState<readonly string[]>([]);
  const [steady, setSteady] = useState<PlgCapture | null>(null);
  const [directionsMarked, setDirectionsMarked] = useState(false);
  const [markedOnce, setMarkedOnce] = useState(false);
  const [steadyStatus, setSteadyStatus] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
    null,
  );
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [setupFeedback, setSetupFeedback] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<ParallelogramFormulaChecks>(EMPTY_PL_FORMULAS);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{
    tone: 'ok' | 'bad';
    text: string;
  } | null>(null);
  const [loggedEntries, setLoggedEntries] = useState<TrackedPlgRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<ParallelogramGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  // Watch How is controlled by demoStepIndex; bench state derived during render.
  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const demoDerived = useMemo<PlgDemoDerived | null>(() => {
    if (!isDemo) return null;
    const trial = demoFrame.trialChip > 0 ? demoFrame.trialChip : 1;
    const chip = spec.chips[trial - 1];
    if (!chip) {
      return { trial, pIds: [], qIds: [], capture: null, marked: false };
    }
    const hasTrial = demoFrame.trialChip > 0;
    const pChips = hasTrial ? composeBoxMass(chip.forcePGwt) : null;
    const qChips = hasTrial ? composeBoxMass(chip.forceQGwt) : null;
    const steadyKind =
      demoFrame.frameKind === 'steady' ||
      demoFrame.frameKind === 'mark' ||
      demoFrame.frameKind === 'calculate';
    const capture =
      hasTrial && steadyKind
        ? plgCaptureFrom(chip.forcePGwt, chip.forceQGwt, chip.thetaDeg)
        : null;
    return {
      trial,
      pIds: pChips ? pChips.map((c) => c.id) : [],
      qIds: qChips ? qChips.map((c) => c.id) : [],
      capture,
      marked: demoFrame.frameKind === 'mark' || demoFrame.frameKind === 'calculate',
    };
  }, [isDemo, demoFrame, spec]);

  const effectiveTrial = demoDerived ? demoDerived.trial : activeTrial;
  const effectivePIds = demoDerived ? demoDerived.pIds : pIds;
  const effectiveQIds = demoDerived ? demoDerived.qIds : qIds;
  const effectiveCapture = demoDerived ? demoDerived.capture : steady;
  const effectiveMarked = demoDerived ? demoDerived.marked : directionsMarked;

  const pGwt = useMemo(() => boxMassGrams(effectivePIds), [effectivePIds]);
  const qGwt = useMemo(() => boxMassGrams(effectiveQIds), [effectiveQIds]);

  const forceBoardScene = useMemo<ForceBoardScene>(() => {
    const steadyNow = Boolean(effectiveCapture && effectiveCapture.steady);
    return {
      forcePGwt: pGwt,
      forceQGwt: qGwt,
      steady: steadyNow,
      thetaDeg: steadyNow && effectiveCapture ? effectiveCapture.thetaDeg : null,
      alphaDeg: steadyNow && effectiveCapture ? effectiveCapture.alphaDeg : null,
      betaDeg: steadyNow && effectiveCapture ? effectiveCapture.betaDeg : null,
      marked: effectiveMarked && steadyNow,
      pHung: effectivePIds.length > 0,
      qHung: effectiveQIds.length > 0,
    };
  }, [pGwt, qGwt, effectiveCapture, effectiveMarked, effectivePIds.length, effectiveQIds.length]);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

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

  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const parsedP = parseGWtInput(logValues.p ?? '');
    const parsedQ = parseGWtInput(logValues.q ?? '');
    const parsedTheta = parseDegreeInput(logValues.theta ?? '');
    const parsedRCalc = parseGWtInput(logValues.r_calc ?? '');
    const parsedWObs = parseGWtInput(logValues.w_obs ?? '');
    if (parsedP !== null) pills.push('P = ' + parsedP + ' g wt');
    if (parsedQ !== null) pills.push('Q = ' + parsedQ + ' g wt');
    if (parsedTheta !== null) pills.push('θ = ' + parsedTheta + '°');
    if (parsedRCalc !== null) pills.push('R = ' + parsedRCalc + ' g wt');
    if (parsedWObs !== null) pills.push('W = ' + parsedWObs + ' g wt');
    return pills;
  }, [logValues]);

  const signalSetupIfReady = (nextMarked: boolean, nextVerified: boolean) => {
    if (isExam || isDemo) return;
    if (!nextMarked || !nextVerified || setupSignalledRef.current) return;
    setupSignalledRef.current = true;
    onActionEvent('setup_complete');
    onCoachEvent('setup_complete');
    coach.reportAction('setup_complete');
  };

  const selectTrial = (trial: number) => {
    const next = Math.min(PLG_TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    const pChips = target ? composeBoxMass(target.forcePGwt) : null;
    const qChips = target ? composeBoxMass(target.forceQGwt) : null;
    setPIds(pChips ? pChips.map((chip) => chip.id) : []);
    setQIds(qChips ? qChips.map((chip) => chip.id) : []);
    setSteady(null);
    setDirectionsMarked(false);
    setSteadyStatus(null);
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    selectTrial(trial);
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= PLG_TRIAL_COUNT) return;
    selectTrial(activeTrial + 1);
  };

  const handleToggleP = (chipId: string) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setPIds((prev) => (prev.includes(chipId) ? prev.filter((id) => id !== chipId) : [...prev, chipId]));
    setSteady(null);
    setDirectionsMarked(false);
    setSteadyStatus(null);
  };

  const handleToggleQ = (chipId: string) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setQIds((prev) => (prev.includes(chipId) ? prev.filter((id) => id !== chipId) : [...prev, chipId]));
    setSteady(null);
    setDirectionsMarked(false);
    setSteadyStatus(null);
  };

  const handleSteadyRing = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    const realizable =
      pGwt > 0 && qGwt > 0 && parallelogramRealizable(pGwt, qGwt, spec.trueWeightGwt);
    const theta = realizable ? parallelogramThetaDeg(pGwt, qGwt, spec.trueWeightGwt) : null;
    if (theta === null) {
      setSteady({ pGwt, qGwt, thetaDeg: NaN, alphaDeg: NaN, betaDeg: NaN, steady: false });
      setDirectionsMarked(false);
      setSteadyStatus({ tone: 'bad', text: 'The ring does not settle with this P and Q.' });
      return;
    }
    setSteady(plgCaptureFrom(pGwt, qGwt, theta));
    setDirectionsMarked(false);
    setSteadyStatus({ tone: 'ok', text: 'The ring is steady.' });
  };

  const handleMarkDirections = () => {
    if (isDemo) return;
    if (!steady || !steady.steady) {
      playSfx('alla-thud');
      setSteadyStatus({
        tone: 'bad',
        text: 'Steady the ring first, then mark the three thread directions.',
      });
      return;
    }
    playSfx('ding-sparkle');
    setDirectionsMarked(true);
    setMarkedOnce(true);
    setSteadyStatus({ tone: 'ok', text: 'Three thread directions marked on the paper.' });
    signalSetupIfReady(true, arrangementVerified);
  };

  const handleSelectArrangement = (optionId: string) => {
    if (isDemo) return;
    setArrangementChoice(optionId);
    const correct = optionId === preset.arrangementOptions.correctId;
    setArrangementVerified(correct);
    if (isExam) return;
    if (correct) {
      playSfx('ding-sparkle');
      signalSetupIfReady(true, true);
    } else {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_arrangement');
      setSetupFeedback({
        tone: 'bad',
        text: 'Not that one — two pulleys above the ring, P on the left thread, Q on the right thread and the unknown W hanging straight down from the ring.',
      });
    }
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      resultantFormula: next.resultantFormula === true,
      equilibriumIdentity: next.equilibriumIdentity === true,
      parallelogramDiagonal: next.parallelogramDiagonal === true,
      ringEquilibrium: next.ringEquilibrium === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const pRaw = (logValues.p ?? '').trim();
    const qRaw = (logValues.q ?? '').trim();
    const thetaRaw = (logValues.theta ?? '').trim();
    const rCalcRaw = (logValues.r_calc ?? '').trim();
    const wObsRaw = (logValues.w_obs ?? '').trim();
    const parsedP = parseGWtInput(pRaw);
    const parsedQ = parseGWtInput(qRaw);
    const parsedTheta = parseDegreeInput(thetaRaw);
    const parsedRCalc = parseGWtInput(rCalcRaw);
    const parsedWObs = parseGWtInput(wObsRaw);

    if (
      pRaw === '' ||
      qRaw === '' ||
      thetaRaw === '' ||
      rCalcRaw === '' ||
      wObsRaw === '' ||
      parsedP === null ||
      parsedQ === null ||
      parsedTheta === null ||
      parsedRCalc === null ||
      parsedWObs === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter P, Q, theta, R calculated and W observed with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const capture = steady && steady.steady ? steady : null;
    const truth: ParallelogramRowTruth = capture
      ? {
          forcePGwt: capture.pGwt,
          forceQGwt: capture.qGwt,
          thetaDeg: capture.thetaDeg,
          steady: true,
        }
      : { forcePGwt: NaN, forceQGwt: NaN, thetaDeg: NaN, steady: false };

    const record = buildBalanceRecord(labId, trial, {
      p: pRaw,
      q: qRaw,
      theta: thetaRaw,
      r_calc: rCalcRaw,
      w_obs: wObsRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedPlgRow[] = [
      ...activeLoggedEntries,
      { recordId: record.id, trialSlot, pRaw, qRaw, thetaRaw, rCalcRaw, wObsRaw, truth },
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

    if (!capture) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the ring was not steady — steady the ring, mark the directions and log again.',
      });
    } else {
      const pOk = Math.abs(parsedP - capture.pGwt) <= PLG_PQ_TOL_GWT + 1e-9;
      const qOk = Math.abs(parsedQ - capture.qGwt) <= PLG_PQ_TOL_GWT + 1e-9;
      const thetaOk = Math.abs(parsedTheta - capture.thetaDeg) <= PLG_THETA_TOL_DEG + 1e-9;
      const rCalcOk =
        Math.abs(parsedRCalc - parallelogramResultantGwt(parsedP, parsedQ, parsedTheta)) <=
        PLG_RCALC_TOL_GWT + 1e-9;
      const wObsOk = Math.abs(parsedWObs - spec.trueWeightGwt) <= PLG_W_TOL_GWT + 1e-9;
      if (pOk && qOk && thetaOk && rCalcOk && wObsOk) {
        playSfx('ding-sparkle');
        coach.reportReadings(uniqueCount);
        setReadingFeedback({
          tone: 'ok',
          text:
            'Logged Trial ' +
            trialSlot +
            ' — the row matches the steady ring and the weight check. ' +
            uniqueCount +
            ' of 6 trial slots done!',
        });
      } else {
        playSfx('alla-thud');
        coach.reportMistake('wrong_reading');
        let text = 'Saved row, but P and Q should be your composed hanger forces (±0.01 g wt).';
        if (pOk && qOk && !thetaOk) {
          text = 'Saved row, but theta should be your protractor reading (±0.1°).';
        } else if (pOk && qOk && thetaOk && !rCalcOk) {
          text =
            'Saved row, but R calculated should follow R² = P² + Q² + 2PQ cos θ for your own row (±0.01 g wt).';
        } else if (pOk && qOk && thetaOk && rCalcOk && !wObsOk) {
          text = 'Saved row, but W observed should match the weight of the given body (±0.1 g wt).';
        }
        setReadingFeedback({ tone: 'bad', text });
      }
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: ParallelogramAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      pRaw: entry.pRaw,
      qRaw: entry.qRaw,
      thetaRaw: entry.thetaRaw,
      rCalcRaw: entry.rCalcRaw,
      wObsRaw: entry.wObsRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeParallelogramAttempt({
      spec,
      formulaFlags: formulaChecks,
      arrangementVerified,
      directionsMarked: markedOnce,
      rows,
      truths,
      weightResult: resultValues.w_mean ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const perChipTruths = activeLoggedEntries
      .map((entry) => {
        const t = entry.truth;
        if (!t.steady) return 'T' + entry.trialSlot + ' not steady';
        return (
          'T' +
          entry.trialSlot +
          ' P=' +
          t.forcePGwt.toFixed(1) +
          ' Q=' +
          t.forceQGwt.toFixed(1) +
          ' θ=' +
          t.thetaDeg.toFixed(1) +
          ' R=' +
          (Number.isFinite(t.thetaDeg) ? spec.trueWeightGwt : NaN).toFixed(2)
        );
      })
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        trueWeightGwt: spec.trueWeightGwt,
        familyId: spec.familyId,
        perChipTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;

  const renderWeightRail = (
    groupId: string,
    ids: readonly string[],
    onToggle: (chipId: string) => void,
    hanger: string,
  ) => (
    <div
      id={groupId}
      role="group"
      aria-label={'Slotted weight box for the ' + hanger + ' hanger'}
      className={
        'mt-3 flex flex-wrap gap-1.5 border-t-2 border-line pt-3 ' +
        (highlightTarget === groupId ? COACH_HIGHLIGHT : '')
      }
    >
      {BS_WEIGHT_BOX.map((chip, index) => {
        const placed = ids.includes(chip.id);
        const duplicates = BS_WEIGHT_BOX.filter((item) => item.label === chip.label).length;
        const ordinal =
          duplicates > 1
            ? ' (' +
              (BS_WEIGHT_BOX.slice(0, index).filter((item) => item.label === chip.label).length + 1) +
              ')'
            : '';
        const aria =
          (placed ? 'Remove the ' : 'Place the ') +
          chip.label +
          ' weight' +
          ordinal +
          ' on the ' +
          hanger +
          ' hanger';
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={placed}
            aria-label={aria}
            disabled={isDemo}
            onClick={() => onToggle(chip.id)}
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
  );

  return (
    <div className="flex flex-col gap-4" data-bs-bench-apparatus="true">
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <span id="bs-pl-badge">
            <Badge tone="mango" mono>
              {preset.supplyBadge}
            </Badge>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span
              id="bs-pl-pan-total-left"
              className="mono-num rounded-full border-2 border-rim bg-elevated px-3 py-0.5 text-xs font-bold text-ink"
            >
              P hanger: {pGwt.toFixed(2)} g wt
            </span>
            <span
              id="bs-pl-pan-total-right"
              className="mono-num rounded-full border-2 border-rim bg-elevated px-3 py-0.5 text-xs font-bold text-ink"
            >
              Q hanger: {qGwt.toFixed(2)} g wt
            </span>
          </div>
        </div>

        <div className={isDemo ? 'pointer-events-none select-none' : undefined}>
          <BalanceScaleSvg
            benchVariant="force-board"
            examMode={isExam}
            disabled={isDemo}
            scene={forceBoardScene}
          />
        </div>

        {/* Instrument outputs: the protractor θ readout and the steady status (ALL modes) */}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            id="bs-pl-angle-readout"
            className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
          >
            {effectiveCapture && effectiveCapture.steady
              ? 'θ = ' + effectiveCapture.thetaDeg.toFixed(1) + '°'
              : 'θ = —'}
          </span>
          <span
            id="bs-pl-steady-status"
            role="status"
            aria-live="polite"
            className={
              'inline-flex min-h-11 items-center rounded-btn border-2 border-rim px-3 text-xs font-bold ' +
              (!steadyStatus
                ? 'bg-elevated text-ink-2'
                : steadyStatus.tone === 'ok'
                  ? 'bg-palm text-[#1A1412]'
                  : 'bg-accent-soft text-accent-text')
            }
          >
            {steadyStatus ? steadyStatus.text : 'No steady reading yet.'}
          </span>
        </div>

        {/* Bench controls */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <Button
            id="bs-pl-steady-btn"
            variant="primary"
            size="md"
            sfx={false}
            disabled={isDemo}
            onClick={handleSteadyRing}
            className={'min-h-11 ' + (highlightTarget === 'bs-pl-steady-btn' ? COACH_HIGHLIGHT : '')}
          >
            Steady the ring
          </Button>
          <Button
            id="bs-pl-mark-btn"
            variant="secondary"
            size="md"
            sfx={false}
            disabled={isDemo}
            onClick={handleMarkDirections}
            className={'min-h-11 ' + (highlightTarget === 'bs-pl-mark-btn' ? COACH_HIGHLIGHT : '')}
          >
            Mark the directions
          </Button>
          <span className="text-xs font-semibold text-ink-2">
            {effectiveCapture && effectiveCapture.steady
              ? 'The ring is held by the two threads; read the angle between them and compute R.'
              : 'Compose P and Q on the hangers, then steady the ring.'}
          </span>
        </div>

        {/* Trial chips: examiner (P, Q) settings, visible by design */}
        <div
          id="bs-pl-trial-chips"
          role="group"
          aria-label="Force-board trial chips"
          className={
            'mt-3 flex flex-wrap gap-2 rounded-btn ' +
            (highlightTarget === 'bs-pl-trial-chips' ? COACH_HIGHLIGHT : '')
          }
        >
          {spec.chips.map((chip) => {
            const active = chip.chip === effectiveTrial;
            const done = loggedSlots.has(chip.chip);
            const label =
              'Trial ' +
              chip.chip +
              ' · P ' +
              chip.forcePGwt.toFixed(1) +
              ' g wt · Q ' +
              chip.forceQGwt.toFixed(1) +
              ' g wt';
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

        {/* The two 16-chip hanger rails */}
        {renderWeightRail('bs-pl-weights-left', effectivePIds, handleToggleP, 'P')}
        {renderWeightRail('bs-pl-weights-right', effectiveQIds, handleToggleQ, 'Q')}
      </div>

      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        zeroChecked={false}
        zeroInput=""
        onZeroInputChange={() => undefined}
        onSaveZero={() => undefined}
        directionsMarked={isDemo ? effectiveMarked : markedOnce}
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
        highlightSubmit={!isExam && loggedSlots.size >= PLG_TRIAL_COUNT}
      />

      {submittedResult ? (
        <section
          id="bs-pl-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">
            True weight W ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.trueWeightGwt.toFixed(1)} g wt
            </strong>
            {' · '}family{' '}
            <strong className="mono-num text-ink">{spec.familyId.toUpperCase()}</strong>
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {submittedResult.rowResults.map((verdict, index) => {
              const entry = activeLoggedEntries[index];
              const truth = entry?.truth;
              const truthText =
                truth && truth.steady
                  ? ' · truth P = ' +
                    truth.forcePGwt.toFixed(1) +
                    ' g wt, Q = ' +
                    truth.forceQGwt.toFixed(1) +
                    ' g wt, θ = ' +
                    truth.thetaDeg.toFixed(1) +
                    '°'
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
                      : !verdict.steadyOk
                        ? 'ring not steady'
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

/* ========================================================================== */
/* MOMENT BAR — metre scale on a knife-edge preset (phy-a-04)                  */
/* ========================================================================== */

interface MomentCapture {
  w1G: number;
  l1Cm: number;
  w2G: number;
  l2Cm: number;
  dCm: number;
  level: boolean;
  net: number;
}

interface TrackedMbRow {
  recordId: string;
  trialSlot: number;
  w1Raw: string;
  l1Raw: string;
  w2Raw: string;
  l2Raw: string;
  wUnknownRaw: string;
  truth: MomentRowTruth;
}

interface MbDemoDerived {
  trial: number;
  w1Ids: readonly string[];
  w2Ids: readonly string[];
  capture: MomentCapture | null;
  zeroChecked: boolean;
}

const EMPTY_MOM_FORMULAS: MomentFormulaChecks = {
  momentsBalance: false,
  unknownMoment: false,
  rotationalEquilibrium: false,
  pivotMoments: false,
};

function mbComposeIds(massG: number): readonly string[] {
  const chips = composeBoxMass(massG);
  return chips ? chips.map((chip) => chip.id) : [];
}

function MomentBarBench({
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
}: ApparatusContract & { preset: MomentBarPreset }) {
  const isExam = mode === 'exam';
  const isDemo = mode === 'auto-demo';

  const spec = useMemo(() => generateMomentSpec(seed, mode), [seed, mode]);
  const trueZeroCm = useMemo(
    () => computeMomentZeroCm(seed, imperfections.zeroError),
    [seed, imperfections.zeroError],
  );
  const trueBalancePointCm = MOM_CG_CM + trueZeroCm;
  const vivaPrompt = useMemo(
    () => pickMomentViva(seed, mode, spec.trueMassG),
    [seed, mode, spec.trueMassG],
  );
  const arrangementOrder = useMemo(() => momentArrangementOrder(seed), [seed]);
  const demoFrames = preset.demoFrames;

  const [activeTrial, setActiveTrial] = useState(1);
  const [w1Ids, setW1Ids] = useState<readonly string[]>([]);
  const [w2Ids, setW2Ids] = useState<readonly string[]>([]);
  const [steady, setSteady] = useState<MomentCapture | null>(null);
  const [steadyStatus, setSteadyStatus] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
    null,
  );
  const [zeroInput, setZeroInput] = useState('');
  const [zeroChecked, setZeroChecked] = useState(false);
  const [arrangementChoice, setArrangementChoice] = useState<string | null>(null);
  const [arrangementVerified, setArrangementVerified] = useState(false);
  const [setupFeedback, setSetupFeedback] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(
    null,
  );
  const [formulaChecks, setFormulaChecks] = useState<MomentFormulaChecks>(EMPTY_MOM_FORMULAS);
  const [logValues, setLogValues] = useState<Record<string, string>>({});
  const [readingFeedback, setReadingFeedback] = useState<{
    tone: 'ok' | 'bad';
    text: string;
  } | null>(null);
  const [loggedEntries, setLoggedEntries] = useState<TrackedMbRow[]>([]);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [vivaSelectedIndex, setVivaSelectedIndex] = useState<number | null>(null);
  const [submittedResult, setSubmittedResult] = useState<MomentGradeResult | null>(null);
  const setupSignalledRef = useRef(false);
  const trialCounterRef = useRef(1);

  const coach = useCoachEngine({
    steps: preset.coachSteps,
    mode,
    playSound: !isExam,
  });

  const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);
  const demoFrame = demoFrames[clampedDemoIndex] ?? demoFrames[0];

  const demoDerived = useMemo<MbDemoDerived | null>(() => {
    if (!isDemo) return null;
    const trial = demoFrame.trialChip > 0 ? demoFrame.trialChip : 1;
    const chip = spec.chips[trial - 1];
    const hasTrial = demoFrame.trialChip > 0;
    if (!chip) {
      return { trial, w1Ids: [], w2Ids: [], capture: null, zeroChecked: demoFrame.frameKind !== 'zero' };
    }
    const steadyKind =
      demoFrame.frameKind === 'hang' ||
      demoFrame.frameKind === 'read' ||
      demoFrame.frameKind === 'calculate' ||
      demoFrame.frameKind === 'results';
    let capture: MomentCapture | null = null;
    if (hasTrial && steadyKind) {
      const net = momentNetGcm(chip.w1G, chip.l1Cm, chip.w2G, chip.l2Cm, spec.trueMassG, chip.dCm);
      capture = {
        w1G: chip.w1G,
        l1Cm: chip.l1Cm,
        w2G: chip.w2G,
        l2Cm: chip.l2Cm,
        dCm: chip.dCm,
        level: net === 0,
        net,
      };
    }
    return {
      trial,
      w1Ids: hasTrial ? mbComposeIds(chip.w1G) : [],
      w2Ids: hasTrial ? mbComposeIds(chip.w2G) : [],
      capture,
      zeroChecked: demoFrame.frameKind !== 'zero',
    };
  }, [isDemo, demoFrame, spec]);

  const effectiveTrial = demoDerived ? demoDerived.trial : activeTrial;
  const effectiveW1Ids = demoDerived ? demoDerived.w1Ids : w1Ids;
  const effectiveW2Ids = demoDerived ? demoDerived.w2Ids : w2Ids;
  const effectiveCapture = demoDerived ? demoDerived.capture : steady;
  const effectiveZeroChecked = demoDerived ? demoDerived.zeroChecked : zeroChecked;

  const effectiveChip = spec.chips[effectiveTrial - 1];
  const w1G = useMemo(() => boxMassGrams(effectiveW1Ids), [effectiveW1Ids]);
  const w2G = useMemo(() => boxMassGrams(effectiveW2Ids), [effectiveW2Ids]);

  const w1PosCm = effectiveChip && effectiveW1Ids.length > 0 ? MOM_CG_CM + effectiveChip.l1Cm : null;
  const w2PosCm = effectiveChip && effectiveW2Ids.length > 0 ? MOM_CG_CM + effectiveChip.l2Cm : null;
  const unknownPosCm = effectiveChip ? MOM_CG_CM - effectiveChip.dCm : null;

  const momentScene = useMemo<MomentBarScene>(() => {
    let tiltDeg = 0;
    if (effectiveCapture && !effectiveCapture.level) {
      const magnitude = 1.5 + Math.min(5.5, Math.abs(effectiveCapture.net) / 200);
      tiltDeg = effectiveCapture.net > 0 ? magnitude : -magnitude;
    }
    return {
      level: effectiveCapture ? effectiveCapture.level : true,
      tiltDeg,
      w1PosCm: effectiveChip && effectiveW1Ids.length > 0 ? MOM_CG_CM + effectiveChip.l1Cm : null,
      w2PosCm: effectiveChip && effectiveW2Ids.length > 0 ? MOM_CG_CM + effectiveChip.l2Cm : null,
      unknownPosCm: effectiveChip ? MOM_CG_CM - effectiveChip.dCm : null,
      w1G,
      w2G,
      unknownG: spec.trueMassG,
      pivotCm: MOM_CG_CM,
      captured: Boolean(effectiveCapture),
    };
  }, [effectiveCapture, effectiveChip, effectiveW1Ids, effectiveW2Ids, w1G, w2G, spec.trueMassG]);

  const activeLoggedEntries = useMemo(() => {
    const activeIds = new Set(sessionReadings.map((r) => r.id));
    return loggedEntries.filter((entry) => activeIds.has(entry.recordId));
  }, [loggedEntries, sessionReadings]);

  const loggedSlots = useMemo(
    () => new Set<number>(activeLoggedEntries.map((entry) => entry.trialSlot)),
    [activeLoggedEntries],
  );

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

  const previewPills = useMemo(() => {
    const pills: string[] = [];
    const parsedW1 = parseMassInput(logValues.w1 ?? '');
    const parsedL1 = parseCmInput(logValues.l1 ?? '');
    const parsedW2 = parseMassInput(logValues.w2 ?? '');
    const parsedL2 = parseCmInput(logValues.l2 ?? '');
    const parsedW = parseMassInput(logValues.w_unknown ?? '');
    if (parsedW1 !== null) pills.push('W₁ = ' + parsedW1 + ' g');
    if (parsedL1 !== null) pills.push('l₁ = ' + parsedL1 + ' cm');
    if (parsedW2 !== null) pills.push('W₂ = ' + parsedW2 + ' g');
    if (parsedL2 !== null) pills.push('l₂ = ' + parsedL2 + ' cm');
    if (parsedW !== null) pills.push('W = ' + parsedW + ' g');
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

  const selectTrial = (trial: number) => {
    const next = Math.min(MOM_TRIAL_COUNT, Math.max(1, Math.trunc(trial)));
    setActiveTrial(next);
    const target = spec.chips[next - 1];
    setW1Ids(target ? mbComposeIds(target.w1G) : []);
    setW2Ids(target ? mbComposeIds(target.w2G) : []);
    setSteady(null);
    setSteadyStatus(null);
  };

  const handleSelectTrial = (trial: number) => {
    if (isDemo) return;
    selectTrial(trial);
    setReadingFeedback(null);
  };

  const advanceTrial = () => {
    if (activeTrial >= MOM_TRIAL_COUNT) return;
    selectTrial(activeTrial + 1);
  };

  const handleToggleW1 = (chipId: string) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setW1Ids((prev) =>
      prev.includes(chipId) ? prev.filter((id) => id !== chipId) : [...prev, chipId],
    );
    setSteady(null);
    setSteadyStatus(null);
  };

  const handleToggleW2 = (chipId: string) => {
    if (isDemo) return;
    playSfx('tactile-clack');
    setW2Ids((prev) =>
      prev.includes(chipId) ? prev.filter((id) => id !== chipId) : [...prev, chipId],
    );
    setSteady(null);
    setSteadyStatus(null);
  };

  const handleSteadyBar = () => {
    if (isDemo) return;
    playSfx('tactile-clack');
    if (!effectiveChip) return;
    const w1Now = boxMassGrams(w1Ids);
    const w2Now = boxMassGrams(w2Ids);
    const net = momentNetGcm(w1Now, effectiveChip.l1Cm, w2Now, effectiveChip.l2Cm, spec.trueMassG, effectiveChip.dCm);
    const level = net === 0;
    setSteady({
      w1G: w1Now,
      l1Cm: effectiveChip.l1Cm,
      w2G: w2Now,
      l2Cm: effectiveChip.l2Cm,
      dCm: effectiveChip.dCm,
      level,
      net,
    });
    setSteadyStatus(
      level
        ? { tone: 'ok', text: 'The bar sits horizontal — the moments balance.' }
        : { tone: 'bad', text: 'The bar tips — the moments do not balance.' },
    );
  };

  const handleSaveZero = () => {
    if (isDemo) return;
    const entered = parseCmInput(zeroInput);
    if (isExam) {
      setZeroChecked(true);
      playSfx('tactile-clack');
      setSetupFeedback({ tone: 'ok', text: 'Balance point saved for this attempt.' });
      return;
    }
    if (zeroInput.trim() === '') {
      setSetupFeedback({
        tone: 'info',
        text: 'Type the balance point in centimetres first — slide the knife-edge until the unloaded scale sits horizontal.',
      });
      return;
    }
    if (entered === null) {
      playSfx('alla-thud');
      setSetupFeedback({
        tone: 'bad',
        text: 'Type the balance point in centimetres, like 50.0 or 50.0 cm.',
      });
      return;
    }
    if (Math.abs(entered - trueBalancePointCm) <= MOM_ZERO_TOL_CM + 1e-9) {
      setZeroChecked(true);
      playSfx('ding-sparkle');
      setSetupFeedback({
        tone: 'ok',
        text: 'Balance point of the unloaded scale (' + trueBalancePointCm.toFixed(1) + ' cm) confirmed!',
      });
      signalSetupIfReady(true, arrangementVerified);
      return;
    }
    playSfx('alla-thud');
    coach.reportMistake('wrong_reading');
    setSetupFeedback({
      tone: 'bad',
      text: 'Not quite — slide the knife-edge until the unloaded scale sits horizontal and enter that position.',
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
        text: 'Not that one — the unknown body hangs on the LEFT of the pivot, the known masses on the RIGHT, with the knife-edge under the centre of gravity.',
      });
    }
  };

  const handleFieldChange = (key: string, next: string) => {
    setLogValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleResultChange = (key: string, next: string) => {
    setResultValues((prev) => ({ ...prev, [key]: next }));
  };

  const handleFormulaChange = (next: Record<string, boolean | undefined>) => {
    setFormulaChecks({
      momentsBalance: next.momentsBalance === true,
      unknownMoment: next.unknownMoment === true,
      rotationalEquilibrium: next.rotationalEquilibrium === true,
      pivotMoments: next.pivotMoments === true,
    });
  };

  const handleLogReading = () => {
    if (isDemo) return;
    const w1Raw = (logValues.w1 ?? '').trim();
    const l1Raw = (logValues.l1 ?? '').trim();
    const w2Raw = (logValues.w2 ?? '').trim();
    const l2Raw = (logValues.l2 ?? '').trim();
    const wUnknownRaw = (logValues.w_unknown ?? '').trim();
    const parsedW1 = parseMassInput(w1Raw);
    const parsedL1 = parseCmInput(l1Raw);
    const parsedW2 = parseMassInput(w2Raw);
    const parsedL2 = parseCmInput(l2Raw);
    const parsedWUnknown = parseMassInput(wUnknownRaw);

    if (
      w1Raw === '' ||
      l1Raw === '' ||
      w2Raw === '' ||
      l2Raw === '' ||
      wUnknownRaw === '' ||
      parsedW1 === null ||
      parsedL1 === null ||
      parsedW2 === null ||
      parsedL2 === null ||
      parsedWUnknown === null
    ) {
      if (!isExam) playSfx('alla-thud');
      setReadingFeedback({
        tone: 'bad',
        text: 'Enter W₁, l₁, W₂, l₂ and the unknown mass W with their units before logging.',
      });
      return;
    }

    const trialSlot = activeTrial;
    const trial = trialCounterRef.current;
    trialCounterRef.current += 1;
    const capture = steady;
    const truth: MomentRowTruth = capture
      ? {
          w1G: capture.w1G,
          l1Cm: capture.l1Cm,
          w2G: capture.w2G,
          l2Cm: capture.l2Cm,
          dCm: capture.dCm,
          level: capture.level,
        }
      : { w1G: NaN, l1Cm: NaN, w2G: NaN, l2Cm: NaN, dCm: NaN, level: false };

    const record = buildBalanceRecord(labId, trial, {
      w1: w1Raw,
      l1: l1Raw,
      w2: w2Raw,
      l2: l2Raw,
      w_unknown: wUnknownRaw,
    });
    onRecordReading(record);
    onActionEvent('reading_recorded');
    onCoachEvent('reading_recorded');

    const nextEntries: TrackedMbRow[] = [
      ...activeLoggedEntries,
      { recordId: record.id, trialSlot, w1Raw, l1Raw, w2Raw, l2Raw, wUnknownRaw, truth },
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

    if (!capture || !capture.level) {
      playSfx('coconut-bonk');
      coach.reportMistake('wrong_reading');
      setReadingFeedback({
        tone: 'bad',
        text: 'Saved row, but the bar was not level when you steadied it — hang the known masses and steady the bar again.',
      });
    } else {
      const w1Ok = Math.abs(parsedW1 - capture.w1G) <= MOM_MASS_TOL_G + 1e-9;
      const w2Ok = Math.abs(parsedW2 - capture.w2G) <= MOM_MASS_TOL_G + 1e-9;
      const l1Ok = Math.abs(parsedL1 - capture.l1Cm) <= MOM_DIST_TOL_CM + 1e-9;
      const l2Ok = Math.abs(parsedL2 - capture.l2Cm) <= MOM_DIST_TOL_CM + 1e-9;
      const wUnknownOk = Math.abs(parsedWUnknown - spec.trueMassG) <= MOM_W_TOL_G + 1e-9;
      if (w1Ok && w2Ok && l1Ok && l2Ok && wUnknownOk) {
        playSfx('ding-sparkle');
        coach.reportReadings(uniqueCount);
        setReadingFeedback({
          tone: 'ok',
          text:
            'Logged Trial ' +
            trialSlot +
            ' — the row matches the hung masses, the hook distances and the mass check. ' +
            uniqueCount +
            ' of 6 trial slots done!',
        });
      } else {
        playSfx('alla-thud');
        coach.reportMistake('wrong_reading');
        let text = 'Saved row, but W₁ and W₂ should be your hung hanger masses (±0.1 g).';
        if (w1Ok && w2Ok && !(l1Ok && l2Ok)) {
          text = 'Saved row, but l₁ and l₂ should be the hook distances from the pivot (±0.1 cm).';
        } else if (w1Ok && w2Ok && l1Ok && l2Ok && !wUnknownOk) {
          text = 'Saved row, but the unknown mass should match the mass of the given body (±0.1 g).';
        }
        setReadingFeedback({ tone: 'bad', text });
      }
    }
    setLogValues({});
    advanceTrial();
  };

  const handleSubmitAttempt = () => {
    if (isDemo) return;
    const rows: MomentAttemptRow[] = activeLoggedEntries.map((entry) => ({
      trialSlot: entry.trialSlot,
      w1Raw: entry.w1Raw,
      l1Raw: entry.l1Raw,
      w2Raw: entry.w2Raw,
      l2Raw: entry.l2Raw,
      wUnknownRaw: entry.wUnknownRaw,
    }));
    const truths = activeLoggedEntries.map((entry) => entry.truth);
    const result = gradeMomentAttempt({
      spec,
      trueBalancePointCm,
      formulaFlags: formulaChecks,
      arrangementVerified,
      enteredBalancePointCm: parseCmInput(zeroInput),
      rows,
      truths,
      massResult: resultValues.mass ?? '',
      vivaCorrect: vivaSelectedIndex !== null && vivaSelectedIndex === vivaPrompt.correctIndex,
    });
    setSubmittedResult(result);

    const perChipTruths = activeLoggedEntries
      .map((entry) => {
        const t = entry.truth;
        if (!t.level) return 'T' + entry.trialSlot + ' not level';
        return (
          'T' +
          entry.trialSlot +
          ' W1=' +
          t.w1G.toFixed(1) +
          ' l1=' +
          t.l1Cm.toFixed(1) +
          ' W2=' +
          t.w2G.toFixed(1) +
          ' l2=' +
          t.l2Cm.toFixed(1) +
          ' d=' +
          t.dCm.toFixed(1)
        );
      })
      .join('; ');

    onSubmitAttempt({
      breakdown: result.breakdown,
      imperfectionsOn: imperfections.zeroError || imperfections.parallaxOffset,
      notes: result.notes,
      meta: {
        trueMassG: spec.trueMassG,
        trueBalancePointCm,
        perChipTruths,
        attemptId: formatAttemptId(seed),
      },
    });
  };

  const highlightTarget = !isExam && !isDemo ? coach.view.targetId ?? null : null;

  const renderHangerRail = (
    groupId: string,
    ids: readonly string[],
    onToggle: (chipId: string) => void,
    hanger: string,
  ) => (
    <div
      id={groupId}
      role="group"
      aria-label={'Weight box for the ' + hanger + ' hanger'}
      className="mt-3 flex flex-wrap gap-1.5 border-t-2 border-line pt-3"
    >
      {BS_WEIGHT_BOX.map((chip, index) => {
        const placed = ids.includes(chip.id);
        const duplicates = BS_WEIGHT_BOX.filter((item) => item.label === chip.label).length;
        const ordinal =
          duplicates > 1
            ? ' (' +
              (BS_WEIGHT_BOX.slice(0, index).filter((item) => item.label === chip.label).length + 1) +
              ')'
            : '';
        const aria =
          (placed ? 'Remove the ' : 'Place the ') +
          chip.label +
          ' weight' +
          ordinal +
          ' on the ' +
          hanger +
          ' hanger';
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={placed}
            aria-label={aria}
            disabled={isDemo}
            onClick={() => onToggle(chip.id)}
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
  );

  return (
    <div className="flex flex-col gap-4" data-bs-bench-apparatus="true">
      {!isExam && !isDemo ? <CoachStrip coach={coach} /> : null}

      <div className="rounded-card border-[2.5px] border-rim bg-card p-2.5 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <span id="bs-mb-badge">
            <Badge tone="mango" mono>
              {preset.supplyBadge}
            </Badge>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span
              id="bs-mb-hanger-w1"
              className="mono-num rounded-full border-2 border-rim bg-elevated px-3 py-0.5 text-xs font-bold text-ink"
            >
              W₁ hanger: {w1G.toFixed(2)} g
            </span>
            <span
              id="bs-mb-hanger-w2"
              className="mono-num rounded-full border-2 border-rim bg-elevated px-3 py-0.5 text-xs font-bold text-ink"
            >
              W₂ hanger: {w2G.toFixed(2)} g
            </span>
          </div>
        </div>

        <div className={isDemo ? 'pointer-events-none select-none' : undefined}>
          <BalanceScaleSvg
            benchVariant="moment-bar"
            examMode={isExam}
            disabled={isDemo}
            scene={momentScene}
          />
        </div>

        {/* Instrument outputs: printed hook positions and the level status (ALL modes) */}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            id="bs-mb-hook-w1-pos"
            className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
          >
            {w1PosCm !== null ? 'W₁ hook at ' + w1PosCm.toFixed(1) + ' cm' : 'W₁ hook —'}
          </span>
          <span
            id="bs-mb-hook-w2-pos"
            className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
          >
            {w2PosCm !== null ? 'W₂ hook at ' + w2PosCm.toFixed(1) + ' cm' : 'W₂ hook —'}
          </span>
          <span
            id="bs-mb-hook-unknown-pos"
            className="mono-num inline-flex min-h-11 items-center rounded-btn border-2 border-rim bg-elevated px-3 text-sm font-bold text-ink"
          >
            {unknownPosCm !== null
              ? 'Unknown hook at ' + unknownPosCm.toFixed(1) + ' cm'
              : 'Unknown hook —'}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            id="bs-mb-level-status"
            role="status"
            aria-live="polite"
            className={
              'inline-flex min-h-11 items-center rounded-btn border-2 border-rim px-3 text-xs font-bold ' +
              (!effectiveCapture
                ? 'bg-elevated text-ink-2'
                : effectiveCapture.level
                  ? 'bg-palm text-[#1A1412]'
                  : 'bg-accent-soft text-accent-text')
            }
          >
            {effectiveCapture
              ? effectiveCapture.level
                ? 'The bar sits horizontal — the moments balance.'
                : 'The bar tips — the moments do not balance.'
              : 'Steady the bar to check the balance.'}
          </span>
        </div>

        {/* Bench control */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
          <Button
            id="bs-mb-steady-btn"
            variant="primary"
            size="md"
            sfx={false}
            disabled={isDemo}
            onClick={handleSteadyBar}
            className={'min-h-11 ' + (highlightTarget === 'bs-mb-steady-btn' ? COACH_HIGHLIGHT : '')}
          >
            Steady the bar
          </Button>
          <span className="text-xs font-semibold text-ink-2">
            {steadyStatus
              ? steadyStatus.text
              : 'Hang the known masses, then steady the bar to check whether it sits horizontal.'}
          </span>
        </div>

        {/* Trial chips: examiner (W1@l1, W2@l2, d) sets, visible by design */}
        <div
          id="bs-mb-trial-chips"
          role="group"
          aria-label="Moment-bar trial chips"
          className={
            'mt-3 flex flex-wrap gap-2 rounded-btn ' +
            (highlightTarget === 'bs-mb-trial-chips' ? COACH_HIGHLIGHT : '')
          }
        >
          {spec.chips.map((chip) => {
            const active = chip.chip === effectiveTrial;
            const done = loggedSlots.has(chip.chip);
            const label =
              'Trial ' +
              chip.chip +
              ' · W₁ ' +
              chip.w1G.toFixed(1) +
              ' g @ ' +
              chip.l1Cm.toFixed(1) +
              ' cm · W₂ ' +
              chip.w2G.toFixed(1) +
              ' g @ ' +
              chip.l2Cm.toFixed(1) +
              ' cm · d ' +
              chip.dCm.toFixed(1) +
              ' cm';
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

        {/* The two 16-chip known-hanger rails */}
        {renderHangerRail('bs-mb-weights-w1', effectiveW1Ids, handleToggleW1, 'W₁')}
        {renderHangerRail('bs-mb-weights-w2', effectiveW2Ids, handleToggleW2, 'W₂')}
      </div>

      <ReadingForm
        preset={preset}
        examMode={isExam}
        disabled={isDemo}
        highlightTarget={highlightTarget}
        zeroChecked={effectiveZeroChecked}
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
        highlightSubmit={!isExam && loggedSlots.size >= MOM_TRIAL_COUNT}
      />

      {submittedResult ? (
        <section
          id="bs-mb-reveal"
          aria-label="Reference values and viva answer"
          className="rounded-card border-[2.5px] border-rim bg-elevated p-4 shadow-[0_3px_0_var(--shadow-ink)]"
        >
          <h3 className="font-display text-base font-bold text-ink">
            Reference Values &amp; Viva Explanation
          </h3>
          <p className="mt-1 text-xs font-semibold text-ink-2">
            True mass W ={' '}
            <strong className="mono-num text-ink">
              {submittedResult.trueValues.trueMassG.toFixed(1)} g
            </strong>
            {' · '}balance point{' '}
            <strong className="mono-num text-ink">{trueBalancePointCm.toFixed(1)} cm</strong>
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {submittedResult.rowResults.map((verdict, index) => {
              const entry = activeLoggedEntries[index];
              const truth = entry?.truth;
              const truthText =
                truth && truth.level
                  ? ' · truth W₁ = ' +
                    truth.w1G.toFixed(1) +
                    ' g at ' +
                    truth.l1Cm.toFixed(1) +
                    ' cm, W₂ = ' +
                    truth.w2G.toFixed(1) +
                    ' g at ' +
                    truth.l2Cm.toFixed(1) +
                    ' cm, d = ' +
                    truth.dCm.toFixed(1) +
                    ' cm'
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
                      : !verdict.levelOk
                        ? 'bar not level'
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
 * Dispatches on the preset's benchVariant: the common-balance path (default) is untouched.
 */
export function BalanceScale(props: ApparatusContract) {
  const preset = getBalanceScalePreset(props.labId);
  const key = props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal;
  if (preset.benchVariant === 'force-board') {
    return <ForceBoardBench key={key} {...props} preset={preset} />;
  }
  if (preset.benchVariant === 'moment-bar') {
    return <MomentBarBench key={key} {...props} preset={preset} />;
  }
  return <BalanceBench key={key} {...props} preset={preset} />;
}

export default BalanceScale;
