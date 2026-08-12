import { describe, expect, it, vi } from 'vitest';
import { createRenderer, renderPlantUml } from '../src/renderer.js';
import { sanitizeSvg } from '../src/sanitizeSvg.js';

describe('PlantUML renderer', () => {
  it('renders a sequence diagram to an SVG string', async () => {
    const svg = await renderPlantUml(`@startuml
Alice -> Bob: Hello
@enduml`);

    expect(svg).toMatch(/^<svg[\s>]/);
    expect(svg).toContain('Alice');
    expect(svg).toContain('Bob');
  });

  it('propagates invalid PlantUML as a rendering error', async () => {
    await expect(
      renderPlantUml(`@startuml
if (
@enduml`),
    ).rejects.toThrow(/PlantUML rendering failed/i);
  });

  it('only invokes the engine once for concurrent identical sources', async () => {
    const engine = vi.fn(async () => '<svg><text>diagram</text></svg>');
    const renderer = createRenderer(engine);

    const [first, second] = await Promise.all([
      renderer.render('same source'),
      renderer.render('same source'),
    ]);

    expect(first).toBe(second);
    expect(engine).toHaveBeenCalledTimes(1);
  });

  it('removes executable content from inline SVG', () => {
    const svg = sanitizeSvg(
      '<svg onload="run()"><script>run()</script><a href="javascript:run()">x</a></svg>',
    );

    expect(svg).not.toMatch(/onload|<script|javascript:/i);
  });
});
