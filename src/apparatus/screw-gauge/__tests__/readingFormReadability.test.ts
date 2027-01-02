import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { ReadingForm } from '../ReadingForm';
import { pickVivaPrompt } from '../engine';

function renderExamForm() {
  return renderToString(
    createElement(ReadingForm, {
      activeSlot: 'wire-1a',
      examMode: true,
      trueZeroErrorMm: 0.03,
      formulaChecks: { lcFormula: false, readingFormula: false, zeroRule: false, areaFormulas: false },
      onFormulaChecksChange: () => undefined,
      enteredLcMm: '',
      onEnteredLcChange: () => undefined,
      enteredZeroErrorMm: '',
      onEnteredZeroErrorChange: () => undefined,
      onConfirmZeroCheck: () => undefined,
      psrInput: '',
      onPsrInputChange: () => undefined,
      csrInput: '',
      onCsrInputChange: () => undefined,
      onLogReading: () => undefined,
      readingFeedback: null,
      loggedCount: 0,
      meanDiameterRaw: '',
      areaRaw: '',
      meanPlateRaw: '',
      onMeanDiameterChange: () => undefined,
      onAreaChange: () => undefined,
      onMeanPlateChange: () => undefined,
      trueValues: { meanDiameterMm: 0.82, meanPlateThicknessMm: 3.43, areaMm2: 0.53 },
      vivaPrompt: pickVivaPrompt(42),
      vivaSelectedIndex: null,
      onVivaSelect: () => undefined,
      onSubmitAttempt: () => undefined,
    }),
  );
}

describe('screw-gauge ReadingForm exam readability', () => {
  it('uses unit-only exam placeholders that never leak guided example answers', () => {
    const html = renderExamForm();
    expect(html).toContain('placeholder="value in mm"');
    expect(html).toContain('placeholder="signed value in mm"');
    expect(html).toContain('placeholder="value with unit"');
    expect(html).toContain('placeholder="value in mm²"');
    expect(html).not.toContain('placeholder="e.g.');
    expect(html).not.toContain('e.g. 0.82');
    expect(html).not.toContain('e.g. 3.43');
    expect(html).not.toContain('e.g. 0.53');
    expect(html).not.toContain('e.g. 0.01');
    expect(html).not.toContain('+0.03');
  });

  it('keeps option rows on the 44px touch-target floor', () => {
    const html = renderExamForm();
    expect(html).not.toContain('min-h-10');
    expect(html).toContain('min-h-11');
  });
});