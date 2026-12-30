import { parseHTML } from 'linkedom';
import { describe, expect, it, vi } from 'vitest';
import {
  renderPlantUmlElements,
  startPlantUmlRenderer,
} from '../src/clientRenderer.js';

describe('client PlantUML renderer', () => {
  it('renders placeholder source into the element on the page', async () => {
    const { document } = parseHTML(
      '<div class="rspress-plantuml" data-plantuml-source="Alice -&gt; Bob"></div>',
    );
    const engine = vi.fn(async () => '<svg><text>Alice</text></svg>');

    await renderPlantUmlElements(document, engine);

    const element = document.querySelector('.rspress-plantuml');
    expect(engine).toHaveBeenCalledWith('Alice -> Bob');
    expect(element?.innerHTML).toBe('<svg><text>Alice</text></svg>');
    expect(element?.getAttribute('data-plantuml-rendered')).toBe('true');
  });

  it('does not render an already processed placeholder again', async () => {
    const { document } = parseHTML(
      '<div data-plantuml-source="diagram" data-plantuml-rendered="true"></div>',
    );
    const engine = vi.fn(async () => '<svg />');

    await renderPlantUmlElements(document, engine);

    expect(engine).not.toHaveBeenCalled();
  });

  it('does not render a placeholder twice when scans overlap', async () => {
    const { document } = parseHTML(
      '<div data-plantuml-source="first"></div><div data-plantuml-source="second"></div>',
    );
    const engine = vi.fn(async source => `<svg><text>${source}</text></svg>`);

    await Promise.all([
      renderPlantUmlElements(document, engine),
      renderPlantUmlElements(document, engine),
    ]);

    expect(engine.mock.calls.map(([source]) => source)).toEqual(['first', 'second']);
  });

  it('renders diagrams sequentially because PlantUML core is stateful', async () => {
    const { document } = parseHTML(
      '<div data-plantuml-source="first"></div><div data-plantuml-source="second"></div>',
    );
    let active = 0;
    let maximumConcurrency = 0;
    const engine = vi.fn(async source => {
      active += 1;
      maximumConcurrency = Math.max(maximumConcurrency, active);
      await new Promise(resolve => setTimeout(resolve, 1));
      active -= 1;
      return `<svg><text>${source}</text></svg>`;
    });

    await renderPlantUmlElements(document, engine);

    expect(maximumConcurrency).toBe(1);
    expect(engine.mock.calls.map(([source]) => source)).toEqual([
      'first',
      'second',
    ]);
  });

  it('shows a useful message when client rendering fails', async () => {
    const { document } = parseHTML(
      '<div class="rspress-plantuml" data-plantuml-source="broken"></div>',
    );
    const engine = vi.fn(async () => {
      throw new Error('syntax error');
    });

    await renderPlantUmlElements(document, engine);

    const element = document.querySelector('.rspress-plantuml');
    expect(element?.textContent).toContain('PlantUML rendering failed: syntax error');
    expect(element?.getAttribute('data-plantuml-rendered')).toBe('error');
  });

  it('removes executable content before inserting client-rendered SVG', async () => {
    const { document } = parseHTML(
      '<div class="rspress-plantuml" data-plantuml-source="diagram"></div>',
    );
    const engine = vi.fn(
      async () =>
        '<svg onload="run()"><script>run()</script><a href="javascript:run()">x</a></svg>',
    );

    await renderPlantUmlElements(document, engine);

    expect(document.querySelector('.rspress-plantuml')?.innerHTML).not.toMatch(
      /onload|<script|javascript:/i,
    );
  });

  it('renders placeholders added after client-side navigation', async () => {
    const { document } = parseHTML('<main></main>');
    const engine = vi.fn(async source => `<svg><text>${source}</text></svg>`);
    let notifyMutation = () => {};
    const observe = vi.fn((callback: () => void) => {
      notifyMutation = callback;
      return () => {};
    });
    startPlantUmlRenderer(document, engine, observe);

    document.querySelector('main')?.insertAdjacentHTML(
      'beforeend',
      '<div data-plantuml-source="new diagram"></div>',
    );
    notifyMutation();
    await vi.waitFor(() => expect(engine).toHaveBeenCalledWith('new diagram'));

    expect(observe).toHaveBeenCalledOnce();
    expect(document.querySelector('svg')?.textContent).toBe('new diagram');
  });
});
