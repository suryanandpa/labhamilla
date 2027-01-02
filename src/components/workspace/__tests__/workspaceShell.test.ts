import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import chemistryCatalogJson from '@data/syllabus/chemistry/catalog.json';
import { RouteAnalytics } from '@/app/App';
import { AppProviders } from '@/app/AppProviders';
import { CoachBar } from '@/components/mascot/CoachBar';
import { AutoDemoBar } from '@/components/workspace/AutoDemoBar';
import { ExamSummaryCard, formatSubmissionNote } from '@/components/workspace/ExamSummaryCard';
import { DEFAULT_ROAST_TIER, ROAST_COPY } from '@/data/roastCopy';
import {
  LandscapeLabStage,
  RotateGate,
  isNarrowPortrait,
} from '@/components/workspace/LandscapeLabStage';
import { LabWorkspace, simulatorPanelHidden } from '@/components/workspace/LabWorkspace';
import { SimulatorPanel } from '@/components/workspace/SimulatorPanel';
import { VivaDebuggerPanel } from '@/components/workspace/VivaDebuggerPanel';
import { StageFullscreenContext } from '@/apparatus/shared/stageContext';
import { createLabObject, createTableObjectSet } from '@/apparatus/shared/lab-table/objectModel';
import { LabTableScene } from '@/apparatus/shared/lab-table/scene/LabTableScene';
import type { TableLayoutEntry } from '@/apparatus/shared/lab-table/scene/geometry';
import type { WorkspaceTabId } from '@/components/workspace/types';
import type { AttemptSubmission, ExamMode, LabDefinition, SubjectCatalog } from '@/types';

/* ------------------------------ Raw source ------------------------------ */

const WORKSPACE_SOURCE = import.meta.glob('../LabWorkspace.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

const STAGE_SOURCE = import.meta.glob('../LandscapeLabStage.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

const RIG_SOURCES = import.meta.glob('../../../apparatus/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function rawSource(map: Record<string, string>, suffix: string): string {
  const entry = Object.entries(map).find(([path]) => path.endsWith(suffix));
  expect(entry, suffix).toBeDefined();
  return entry?.[1] ?? '';
}

/* ------------------------------ LabWorkspace ---------------------------- */

const chemistryCatalog = chemistryCatalogJson as unknown as SubjectCatalog;
const baseLab = chemistryCatalog.labs.find((lab) => lab.id === 'che-04-salt-analysis');
if (!baseLab) throw new Error('missing che-04 fixture');

/** Non-registered apparatus id so SimulatorPanel renders its Coming Soon branch in SSR. */
const fixtureLab: LabDefinition = { ...baseLab, apparatusId: 'app-shell-fixture-missing' };
const fixtureCatalog: SubjectCatalog = { ...chemistryCatalog, labs: [fixtureLab] };

function renderWorkspace(): string {
  return renderToStaticMarkup(
    createElement(
      AppProviders,
      null,
      createElement(
        MemoryRouter,
        { initialEntries: ['/lab/che-04-salt-analysis'] },
        createElement(LabWorkspace, { lab: fixtureLab, catalog: fixtureCatalog }),
      ),
    ),
  );
}

function renderStage(overrides: Partial<Parameters<typeof LandscapeLabStage>[0]> = {}): string {
  const props: Parameters<typeof LandscapeLabStage>[0] = {
    lab: fixtureLab,
    catalog: fixtureCatalog,
    mode: 'learn',
    onModeChange: () => undefined,
    tab: 'simulator',
    onTabChange: () => undefined,
    observationCount: 0,
    guidedSteps: fixtureLab.recordBlueprint.procedure,
    guidedStep: 0,
    onGuidedStepChange: () => undefined,
    clue: 'Look at the tube.',
    watchSteps: ['Frame one', 'Frame two'],
    watchIndex: 0,
    onWatchIndexChange: () => undefined,
    elapsedLabel: '00:00',
    seedLabel: 'Not used in this mode',
    reportUrl: '/report',
    idBase: 'lab-tabs',
    children: createElement(SimulatorPanel, {
      lab: fixtureLab,
      mode: 'learn',
      seed: 0,
      onJump: () => undefined,
    }),
    ...overrides,
  };
  return renderToStaticMarkup(
    createElement(
      AppProviders,
      null,
      createElement(
        MemoryRouter,
        { initialEntries: ['/lab/che-04-salt-analysis'] },
        createElement(LandscapeLabStage, props),
      ),
    ),
  );
}

const sceneSet = createTableObjectSet(
  [
    createLabObject({
      id: 'sample-jar',
      kind: 'salt-container',
      label: 'Given sample',
      slotId: 'bench-a',
    }),
  ],
  [{ id: 'shelf-1', kind: 'shelf' }],
);
const sceneLayout: TableLayoutEntry[] = [{ id: 'sample-jar', zone: 'bench' }];

function renderLabTableScene(insideStage: boolean): string {
  const scene = createElement(LabTableScene, {
    objectSet: sceneSet,
    layoutEntries: sceneLayout,
    carryId: null,
    outcome: null,
    quip: null,
    quipNonce: 0,
    stageOrder: [],
    stageLabels: {},
    stageCurrent: '',
    shelfLegend: [],
    examMode: false,
    demoMode: false,
    lastBeat: null,
    onActivate: () => undefined,
    onVerb: () => undefined,
  });
  return renderToStaticMarkup(
    insideStage
      ? createElement(StageFullscreenContext.Provider, { value: true }, scene)
      : scene,
  );
}

describe('Lane A — keep-mounted bench wrapper', () => {
  it('simulatorPanelHidden hides the bench on every non-bench tab only', () => {
    expect(simulatorPanelHidden('simulator')).toBe(false);
    for (const tab of ['observations', 'record', 'viva', 'video'] as const) {
      expect(simulatorPanelHidden(tab as WorkspaceTabId), tab).toBe(true);
    }
  });

  it('renders one active tabpanel while the bench wrapper stays visible and mounted', () => {
    const html = renderWorkspace();
    expect(html).toContain('id="lab-tabs-panel-simulator"');
    const benchTag = html.match(/<div[^>]*id="lab-tabs-panel-simulator"[^>]*>/)?.[0] ?? '';
    expect(benchTag.length).toBeGreaterThan(0);
    expect(/\shidden(=|\s|>)/.test(benchTag)).toBe(false);
    expect(benchTag).not.toMatch(/\sinert(=|\s|>)/);
    expect(benchTag).not.toContain('aria-hidden=');
    expect(html.match(/role="tabpanel"/g) ?? []).toHaveLength(1);
    expect(html).toContain('aria-labelledby="sim-stage-heading"');
    expect(html).toContain('id="sim-stage-heading"');
    expect(html).toContain('class="sr-only">Your bench</h2>');
    expect(html).not.toContain('id="lab-tabs-panel-observations"');
    expect(html).not.toContain('id="lab-tabs-panel-record"');
    expect(html).not.toContain('id="lab-tabs-panel-viva"');
    expect(html).not.toContain('id="lab-tabs-panel-video"');
  });

  it('pins the keep-mounted wrapper, the fullscreen stage mount and the New Attempt reset', () => {
    const source = rawSource(WORKSPACE_SOURCE, 'LabWorkspace.tsx');
    expect(source.length).toBeGreaterThan(500);
    expect(source).toContain('<LandscapeLabStage');
    expect(source).toContain('simulatorPanelHidden(tab)');
    expect(source).not.toContain('hidden={simulatorPanelHidden(tab)}');
    expect(source).toContain('inert={simulatorPanelHidden(tab) || undefined}');
    expect(source).toContain('aria-hidden={simulatorPanelHidden(tab) || undefined}');
    expect(source).toContain("simulatorPanelHidden(tab) && 'pointer-events-none'");
    expect(source).toContain('hideHeading');
    expect(source).toContain("role={tab === 'simulator' ? 'tabpanel' : undefined}");
    expect(source).toContain('showStepCounter={!isLiveApparatus}');
    expect(source).not.toContain("tab === 'simulator' ? (");
    expect(source).toContain('data-subject={catalog.subject}');
    expect(source).toContain('data-last-coach-event={isExam ? undefined : (lastCoachEvent ?? undefined)}');
    const newAttempt = source.slice(
      source.indexOf('const handleNewAttempt'),
      source.indexOf('const handleRecordReading'),
    );
    expect(newAttempt).toContain('setResetSignal((count) => count + 1)');
    expect(newAttempt).toContain('observations.reset()');
    expect(source).toContain('onNewAttempt={handleNewAttempt}');
  });

  it('hides the shell CoachBar step counter and Back/Next when a live bench shows its own', () => {
    const steps = ['Step one text', 'Step two text', 'Step three text'];
    const renderBar = (mode: ExamMode, showStepCounter?: boolean, clue?: string) =>
      renderToStaticMarkup(
        createElement(
          AppProviders,
          null,
          createElement(CoachBar, {
            mode,
            steps,
            ...(showStepCounter === undefined ? {} : { showStepCounter }),
            ...(clue === undefined ? {} : { clue }),
          }),
        ),
      );

    const shown = renderBar('learn');
    expect(shown).toContain('Step 1 of 3');
    expect(shown).toContain('Step one text');
    expect(shown).toContain('Back');
    expect(shown).toContain('Next');

    const hidden = renderBar('learn', false);
    expect(hidden).not.toContain('Step 1 of 3');
    expect(hidden).toContain('Step one text');
    expect(hidden).not.toContain('Back');
    expect(hidden).not.toContain('Next');
    expect(hidden).not.toContain('mt-2.5 flex flex-wrap items-center gap-2');

    const hiddenWithClue = renderBar('learn', false, 'Look closely at the tube.');
    expect(hiddenWithClue).not.toContain('Back');
    expect(hiddenWithClue).not.toContain('Next');
    expect(hiddenWithClue).toContain('mt-2.5 flex flex-wrap items-center gap-2');
    expect(hiddenWithClue).toContain(ROAST_COPY[DEFAULT_ROAST_TIER].clueBtn);

    const examDefault = renderBar('exam');
    const examGated = renderBar('exam', false);
    expect(examDefault).not.toMatch(/Step \d+ of \d+/);
    expect(examGated).not.toMatch(/Step \d+ of \d+/);
  });

  it('hides the AutoDemoBar step badge on live labs and keeps it on catalog previews', () => {
    const steps = ['Frame one', 'Frame two', 'Frame three'];
    const renderDemo = (isLive: boolean) =>
      renderToStaticMarkup(
        createElement(AutoDemoBar, {
          steps,
          stepIndex: 0,
          onStepChange: () => undefined,
          isLive,
        }),
      );

    const preview = renderDemo(false);
    expect(preview).toContain('Step 1 of 3');
    expect(preview).toContain('Frame one');

    const live = renderDemo(true);
    expect(live).not.toMatch(/Step \d+ of \d+/);
    expect(live).toContain('Frame one');
  });

  it('keys every apparatus wrapper on resetSignal so New Attempt remounts the hidden bench', () => {
    const wrappers = [
      'lab-table/LabTable.tsx',
      'lab-table/TitrationLabTable.tsx',
      'lab-table/CoolingLabTable.tsx',
      'lab-table/ZooLabTable.tsx',
      'titration-rig/TitrationRig.tsx',
      'test-tube-rack/TestTubeRack.tsx',
      'virtual-microscope/VirtualMicroscope.tsx',
      'timed-spotter/TimedSpotter.tsx',
      'screw-gauge/ScrewGauge.tsx',
      'spherometer/Spherometer.tsx',
      'vernier-callipers/VernierCallipers.tsx',
      'circuit-bench/CircuitBench.tsx',
      'metre-bridge/MetreBridge.tsx',
      'optical-bench/OpticalBench.tsx',
      'oscillation-rig/OscillationRig.tsx',
      'balance-scale/BalanceScale.tsx',
    ];
    const directKeyRe =
      /key=\{props\.(?:labId \+ ':' \+ props\.)?mode \+ ':' \+ props\.seed \+ ':' \+ props\.resetSignal\}/;
    const keyConstLine =
      "const key = props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal;";
    const keyTail = "mode + ':' + props.seed + ':' + props.resetSignal";
    for (const suffix of wrappers) {
      const source = rawSource(RIG_SOURCES, suffix);
      expect(source.length, suffix).toBeGreaterThan(100);
      expect(source.includes(keyTail), suffix).toBe(true);
      const direct = directKeyRe.test(source);
      const viaConst = source.includes(keyConstLine) && source.includes('key={key}');
      expect(direct || viaConst, suffix).toBe(true);
    }
  });
});

/* ---------------------- Fullscreen Landscape Lab Stage ------------------ */

describe('Fullscreen Landscape Stage', () => {
  it('renders the fixed viewport stage with closed drawer, mode radios and one step counter', () => {
    const html = renderWorkspace();
    expect(html).toContain('data-stage="fullscreen"');
    expect(html).toContain(
      'fixed inset-0 z-50 flex h-dvh w-dvw flex-col overflow-hidden bg-canvas',
    );
    expect(html).toContain('data-subject="chemistry"');
    expect(html).toMatch(/role="radio"[^>]*aria-label="Exam Test"|aria-label="Exam Test"[^>]*role="radio"/);
    expect(html).toContain('aria-label="Guided Practice"');
    expect(html).toContain('aria-label="Watch How"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('>Bench<');
    expect(html).toContain('>Table (0)<');
    expect(html).toContain('>Record<');
    expect(html).toContain('>Viva<');
    expect(html).toContain('>Video<');
    expect(html.match(/Step \d+ of \d+/g) ?? []).toHaveLength(1);
    expect(html).not.toContain('aria-label="Close panel"');
    expect(html).not.toContain('Rotate your phone sideways');
  });

  it('shows one counter and a compact Watch How strip above the dock', () => {
    const html = renderStage({ mode: 'auto-demo' });
    expect(html.match(/Step \d+ of \d+/g) ?? []).toHaveLength(1);
    expect(html).toContain('aria-label="Previous step"');
    expect(html).toContain('aria-label="Next step"');
    expect(html).toContain('Frame one');
  });

  it('renders the rotate gate card with all three chunky actions', () => {
    const gate = renderToStaticMarkup(
      createElement(RotateGate, {
        onFullscreenSideways: () => undefined,
        onUsePortrait: () => undefined,
        onBack: () => undefined,
      }),
    );
    expect(gate).toContain('role="dialog"');
    expect(gate).toContain('Rotate your phone sideways');
    expect(gate).toMatch(/Labs fit best in landscape view with big bottles, rulers (?:&amp;|&) dials\./);
    expect(gate).toContain('Fullscreen sideways');
    expect(gate).toContain('Use portrait mode anyway');
    expect(gate).toContain('← Back to list');
    expect(gate).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it('detects narrow portrait phones and persists session bypass', () => {
    expect(isNarrowPortrait(360, 780)).toBe(true);
    expect(isNarrowPortrait(780, 360)).toBe(false);
    expect(isNarrowPortrait(820, 1100)).toBe(false);
    const source = rawSource(STAGE_SOURCE, 'LandscapeLabStage.tsx');
    expect(source).toContain('sessionStorage.getItem(PORTRAIT_BYPASS_KEY');
    expect(source).toContain('sessionStorage.setItem(PORTRAIT_BYPASS_KEY');
    expect(source).toContain('setBypassed(true)');
  });

  it('opens the right drawer with Close, bottom-sheet support and the Viva exam guard', () => {
    const html = renderStage({
      tab: 'viva',
      mode: 'exam',
      onNewAttempt: () => undefined,
      drawerContent: createElement(VivaDebuggerPanel, {
        lab: fixtureLab,
        mode: 'exam',
        onSwitchToLearn: () => undefined,
      }),
    });
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('id="lab-tabs-panel-viva"');
    expect(html).toContain('aria-labelledby="lab-tabs-tab-viva"');
    expect(html).toContain('aria-label="Close panel"');
    expect(html).toContain('w-[min(24rem,92vw)]');
    expect(html).toContain('inset-y-0 right-0');
    // SimulatorPanel child stays mounted behind the open drawer.
    expect(html).toContain('id="sim-stage-heading"');
    expect(html).toContain('Hidden during Exam Test');
    expect(html).not.toContain('Show answer');
    expect(html).not.toMatch(/Step \d+ of \d+/);
    expect(html).not.toContain('aria-label="Clue"');
    expect(html).toContain('aria-label="New Attempt"');
    expect(html).toContain('role="timer"');

    const source = rawSource(STAGE_SOURCE, 'LandscapeLabStage.tsx');
    expect(source).toContain('max-h-[78dvh]');
    expect(source).toContain('inset-x-0 bottom-0');
    expect(source).toContain('event.key !== \'Escape\'');
    expect(source).toContain('onClick={closeDrawer}');
    expect(source).toContain('tabButtonRefs.current[tab]?.focus()');
    expect(source).toContain('tabButtonRefs.current[item.id] = node');
  });

  it('keeps mobile header controls reachable, tightens short-screen chrome and avoids nested main', () => {
    const source = rawSource(STAGE_SOURCE, 'LandscapeLabStage.tsx');
    expect(source).not.toContain('<main');
    expect(source.match(/overscroll-contain/g) ?? []).toHaveLength(4);
    expect(source).toContain('min-w-0 flex-1 truncate');
    expect(source).toContain("'hidden sm:inline-flex'");
    expect(source).toContain('sm:hidden');
    expect(source).toContain('min-h-11');
    expect(source).toContain('[@media(max-height:480px)]:flex-row');
    expect(source).toContain('[@media(max-height:480px)]:gap-1');
    expect(source).toContain('[@media(max-height:480px)]:py-1');
    expect(source).not.toContain('transition' + '-all');
    const html = renderStage();
    expect(html.match(/<main\b/g) ?? []).toHaveLength(0);
  });

  it('hides #lt-fullscreen-btn inside the stage context and keeps it standalone', () => {
    expect(renderLabTableScene(false)).toContain('id="lt-fullscreen-btn"');
    expect(renderLabTableScene(true)).not.toContain('id="lt-fullscreen-btn"');
  });
});

/* ------------------------------ ExamSummaryCard ------------------------- */

describe('ExamSummaryCard note humanizer', () => {
  it('formats machine notes and leaves full sentences untouched', () => {
    expect(formatSubmissionNote('practice-readiness-items:0/5')).toBe('Practice readiness: 0/5');
    expect(formatSubmissionNote('practice-readiness-items:5/5')).toBe('Practice readiness: 5/5');
    expect(formatSubmissionNote('trial_slot_reused')).toBe('Trial slot reused');
    expect(formatSubmissionNote('missing_or_wrong_unit')).toBe('Missing or wrong unit');
    expect(formatSubmissionNote('No DHSE marks — practice readiness only.')).toBe(
      'No DHSE marks — practice readiness only.',
    );
  });

  it('renders the humanised flag on the post-submit card', () => {
    const submission: AttemptSubmission = {
      breakdown: {
        items: [
          {
            id: 'viva',
            label: 'Viva voce',
            earned: 1,
            maxMarks: 2,
            ratio: 0.5,
            full: false,
            zero: false,
            feedback: 'Half the viva marks.',
          },
        ],
        earnedTotal: 1,
        maxTotal: 2,
        percentage: 50,
        passed: true,
        verdict: 'pass',
        summary: 'Half the verified marks.',
      },
      imperfectionsOn: false,
      notes: ['practice-readiness-items:1/5'],
    };
    const html = renderToStaticMarkup(
      createElement(
        AppProviders,
        null,
        createElement(ExamSummaryCard, { submission, onNewAttempt: () => undefined }),
      ),
    );
    expect(html).toContain('Practice readiness: 1/5');
    expect(html).not.toContain('practice-readiness-items:');
  });
});

/* ------------------------------ App analytics --------------------------- */

describe('RouteAnalytics host guard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders no Vercel insights on SSR (no window) and non-Vercel hosts', () => {
    const render = () =>
      renderToStaticMarkup(
        createElement(MemoryRouter, null, createElement(RouteAnalytics)),
      );
    expect(render()).not.toContain('_vercel/insights');
    vi.stubGlobal('window', { location: { hostname: 'localhost' } });
    vi.stubGlobal('navigator', { onLine: true });
    expect(render()).not.toContain('_vercel/insights');
  });
});
