import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppFooter } from '../AppShell';

describe('AppFooter', () => {
  it('keeps an About & Licenses link to /about with the license summary', () => {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(AppFooter)),
    );
    expect(html).toContain('<footer');
    expect(html).toContain('href="/about"');
    expect(html).toContain('About &amp; Licenses');
    expect(html).toContain('MIT');
    expect(html).toContain('CC BY-SA 4.0');
  });
});
