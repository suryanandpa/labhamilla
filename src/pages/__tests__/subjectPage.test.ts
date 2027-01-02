import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import SubjectPage from '../SubjectPage';

function renderSubject(id: string): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/subject/' + id] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/subject/:subjectId',
          element: createElement(SubjectPage),
        }),
      ),
    ),
  );
}

function detailsSlice(html: string): string {
  const start = html.indexOf('<details');
  const end = html.indexOf('</details>');
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

describe('SubjectPage simplified hero', () => {
  it('renders only badge, title and one tight factual one-liner', () => {
    const html = renderSubject('physics');
    expect(html).toContain('40 marks · 19 practicals');
    expect(html).not.toContain('Measure, verify and graph');
    expect(html).not.toContain('The DHSE Physics practical examination has two experiments');
    expect(html).not.toContain('Scheme marks');
    expect(html).not.toContain('Indexed');
    expect(html).not.toContain('2 experiments: 1 from Section A');
    expect(html).not.toContain('5 + 2 + 6 + 4 + 1 = 18 marks');
  });
});

describe('SubjectPage experiment cards', () => {
  it('renders compact cards with a chunky Start Experiment link to each lab', () => {
    const html = renderSubject('physics');
    expect(html).toContain('Start Experiment');
    expect(html).toContain('href="/lab/');
    expect(html).toContain('min-h-11 w-full sm:w-auto');
  });
});

describe('SubjectPage marking scheme accordion', () => {
  it('renders collapsed by default below the experiments list', () => {
    const html = renderSubject('physics');
    const details = detailsSlice(html);
    const openingTag = details.slice(0, details.indexOf('>') + 1);
    expect(openingTag).not.toMatch(/\sopen(=|\s|>)/);
    expect(details).toContain('DHSE marking scheme');
    expect(details).not.toContain('Status');
    expect(details).not.toContain('Verified');
    expect(details).not.toContain('Awaiting circular');

    const experimentsIndex = html.indexOf('id="experiments-heading"');
    expect(experimentsIndex).toBeGreaterThan(-1);
    expect(experimentsIndex).toBeLessThan(html.indexOf('<details'));
  });

  it('renders multiplication as a real × sign, never as mangled text', () => {
    const html = renderSubject('physics');
    expect(html).toContain('5 × 2 = 10');
    expect(html).toContain('2 × 2 = 4');
    expect(html).not.toContain(' A- ');
  });

  it('keeps honest null marks safe on unpinned subjects', () => {
    const html = renderSubject('chemistry');
    expect(html).toContain('40 marks · 5 practicals');
    expect(html).toContain('Not itemised');
    expect(html).toContain('awaiting official circular verification');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('0/0');
  });
});
