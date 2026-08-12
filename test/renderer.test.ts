import { describe, expect, it, vi } from 'vitest';
import { createRenderer, renderPlantUml } from '../src/renderer.js';
import { sanitizeSvg } from '../src/sanitizeSvg.js';

describe('PlantUML renderer', () => {
  it('renders a sequence diagram to a PNG data URL', async () => {
    const dataUrl = await renderPlantUml(`@startuml
Alice -> Bob: Hello
@enduml`);

    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
    const png = Buffer.from(dataUrl.split(',')[1], 'base64');
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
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
    expect(first).toMatch(/^data:image\/png;base64,/);
    expect(engine).toHaveBeenCalledTimes(1);
  });

  it('removes executable content from inline SVG', () => {
    const svg = sanitizeSvg(
      '<svg onload="run()"><script>run()</script><a href="javascript:run()">x</a></svg>',
    );

    expect(svg).not.toMatch(/onload|<script|javascript:/i);
  });
});
