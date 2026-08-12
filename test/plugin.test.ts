import { describe, expect, it } from 'vitest';
import { pluginPlantUml } from '../src/index.js';
import { remarkPlantUml } from '../src/remarkPlantUml.js';

describe('pluginPlantUml', () => {
  it('registers the PlantUML remark transformer with Rspress', () => {
    const plugin = pluginPlantUml();

    expect(plugin.name).toBe('rspress-plugin-plantuml');
    expect(plugin.markdown?.remarkPlugins).toContain(remarkPlantUml);
  });

  it('registers the browser renderer as a global UI component', () => {
    const plugin = pluginPlantUml();

    expect(plugin.globalUIComponents).toEqual([
      expect.stringMatching(/PlantUmlClient\.js$/),
    ]);
  });

  it('registers styles that isolate SVG text metrics from the Rspress theme', () => {
    const plugin = pluginPlantUml();

    expect(plugin.globalStyles).toMatch(/plantuml\.css$/);
  });
});
