import { createHash } from 'node:crypto';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import {
  initializePlantUmlCore,
  withPlantUmlEnvironment,
} from './nodeAdapter.js';
import { sanitizeSvg } from './sanitizeSvg.js';

export type PlantUmlEngine = (source: string) => Promise<string>;

export interface PlantUmlRenderer {
  render(source: string): Promise<string>;
  clearCache(): void;
}

export function createRenderer(engine: PlantUmlEngine): PlantUmlRenderer {
  const cache = new Map<string, Promise<string>>();

  return {
    render(source) {
      const key = createHash('sha256')
        .update(JSON.stringify({ source }))
        .digest('hex');
      let result = cache.get(key);
      if (!result) {
        result = engine(source).then(svg => {
          assertNoErrorDiagram(svg);
          return svgToPngDataUrl(sanitizeSvg(svg));
        });
        cache.set(key, result);
        result.catch(() => cache.delete(key));
      }
      return result;
    },
    clearCache() {
      cache.clear();
    },
  };
}

export async function svgToPngDataUrl(svg: string): Promise<string> {
  const image = await loadImage(Buffer.from(svg));
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function assertNoErrorDiagram(svg: string): void {
  const error = svg.match(
    /(?:Syntax Error\?|An error has occurred|No valid diagram found)[^<]*/i,
  );
  if (error) {
    const location = svg.match(/\[From textarea \(line \d+\)\s*\]/i)?.[0];
    throw new Error(
      `PlantUML rendering failed: ${[location, error[0]].filter(Boolean).join(' ')}`,
    );
  }
}

const renderer = createRenderer(renderWithPlantUmlCore);

export function renderPlantUml(source: string): Promise<string> {
  return renderer.render(source);
}

async function renderWithPlantUmlCore(source: string): Promise<string> {
  try {
    await initializePlantUmlCore();
    const { renderToString } = await import('@plantuml/core');
    return await withPlantUmlEnvironment(
      () =>
        new Promise<string>((resolve, reject) => {
          renderToString(source.split(/\r?\n/), resolve, message => {
            reject(new Error(String(message)));
          });
        }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`PlantUML rendering failed: ${message}`, { cause: error });
  }
}
