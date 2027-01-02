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
import { LabWorkspace, simulatorPanelHidden } from '@/components/workspace/LabWorkspace';
import type { WorkspaceTabId } from '@/components/workspace/types';
import type { AttemptSubmission, ExamMode, LabDefinition, SubjectCatalog } from '@/types';

/* ------------------------------ Raw source ------------------------------ */

const WORKSPACE_SOURCE = import.meta.glob('../LabWorkspace.tsx', {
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
    expect(html.match(/role="tabpanel"/g) ?? []).toHaveLength(1);
    expect(html).toContain('aria-labelledby="sim-stage-heading"');
    expect(html).not.toContain('id="lab-tabs-panel-observations"');
    expect(html).not.toContain('id="lab-tabs-panel-record"');
    expect(html).not.toContain('id="lab-tabs-panel-viva"');
    expect(html).not.toContain('id="lab-tabs-panel-video"');
  });

  it('pins the keep-mounted wrapper, the single counter call site and the New Attempt reset', () => {
    const source = rawSource(WORKSPACE_SOURCE, 'LabWorkspace.tsx');
    expect(source.length).toBeGreaterThan(500);
    expect(source).toContain('simulatorPanelHidden(tab)');
    expect(source).toContain('hidden={simulatorPanelHidden(tab)}');
    expect(source).toContain("role={tab === 'simulator' ? 'tabpanel' : undefined}");
    expect(source).toContain('showStepCounter={!isLiveApparatus}');
    expect(source).not.toContain("tab === 'simulator' ? (");
    const newAttempt = source.slice(
      source.indexOf('const handleNewAttempt'),
      source.indexOf('const handleRecordReading'),
    );
    expect(newAttempt).toContain('setResetSignal((count) => count + 1)');
    expect(newAttempt).toContain('observations.reset()');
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
