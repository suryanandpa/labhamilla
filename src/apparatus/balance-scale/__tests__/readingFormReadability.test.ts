import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { ReadingForm } from '../ReadingForm';
import { BALANCE_PRESET } from '../balanceScalePresets';
import { balanceArrangementOrder, pickBalanceViva } from '../engine';

function renderForm(overrides: Record<string, unknown> = {}) {
  return renderToString(
    createElement(ReadingForm, {
      preset: BALANCE_PRESET,
      examMode: false,
      zeroChecked: false,
      zeroInput: '',
      onZeroInputChange: () => undefined,
      onSaveZero: () => undefined,
      setupFeedback: null,
      arrangementOrder: balanceArrangementOrder(42),
      arrangementChoice: null,
      onSelectArrangement: () => undefined,
      formulaChecks: {},
      onFormulaChecksChange: () => undefined,
      activeTrial: 1,
      loggedSlots: new Set<number>(),
      fieldValues: {},
      onFieldChange: () => undefined,
      onLogReading: () => undefined,
      readingFeedback: null,
      previewPills: [],
      resultValues: {},
      onResultChange: () => undefined,
      vivaPrompt: pickBalanceViva(42, 'learn', 25.34),
      vivaSelectedIndex: null,
      onVivaSelect: () => undefined,
      onSubmitAttempt: () => undefined,
      ...overrides,
    }),
  );
}

describe('balance-scale ReadingForm readability and exam placeholders', () => {
  it('masks guided example placeholders in Exam Test', () => {
    const html = renderForm({ examMode: true, vivaPrompt: pickBalanceViva(42, 'exam', 25.34) });
    expect(html).toContain('placeholder="value in div"');
    expect(html).not.toContain('placeholder="e.g.');
  });

  it('renders neutral info setup feedback without the error palette', () => {
    const html = renderForm({
      setupFeedback: {
        tone: 'info',
        text: 'Type the resting position in divisions first — release the unloaded beam and read its two turning points.',
      },
    });
    expect(html).toContain('Type the resting position in divisions first');
    expect(html).toMatch(/<p role="status" aria-live="polite" class="[^"]*border-line bg-elevated text-ink-2">[\s\S]*?Type the resting position in divisions first/);
    expect(html).not.toMatch(/bg-accent-soft[^"]*"[^>]*>Type the resting position/);
  });

  it('draws the arrangement mini diagrams at a legible mobile width with larger labels', () => {
    const html = renderForm();
    expect(html).toContain('className="h-auto w-24 shrink-0 sm:w-full"'.replace('className=', 'class='));
    expect(html).toContain('font-size="12"');
    expect(html).toContain('leading-snug');
    expect(html).not.toContain('micro-label flex-1');
  });
});