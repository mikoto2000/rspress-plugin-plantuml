import { createCanvas } from '@napi-rs/canvas';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { parseHTML } from 'linkedom';

const require = createRequire(import.meta.url);
let initialization: Promise<void> | undefined;
let renderQueue = Promise.resolve();

type MutableGlobal = Record<string, unknown>;

export function initializePlantUmlCore(): Promise<void> {
  initialization ??= initialize();
  return initialization;
}

export async function withPlantUmlEnvironment<T>(
  callback: () => Promise<T>,
): Promise<T> {
  const previous = renderQueue;
  let release!: () => void;
  renderQueue = new Promise<void>(resolve => {
    release = resolve;
  });
  await previous;

  const globals = globalThis as unknown as MutableGlobal;
  const saved = new Map<string, unknown>();
  for (const key of ['window', 'document', 'XMLSerializer']) {
    saved.set(key, globals[key]);
  }

  installDomGlobals(globals);
  try {
    return await callback();
  } finally {
    for (const [key, value] of saved) restoreGlobal(globals, key, value);
    release();
  }
}

async function initialize(): Promise<void> {
  const globals = globalThis as unknown as MutableGlobal;
  const vizPath = require.resolve('@plantuml/core/viz-global.js');
  const vizSource = await readFile(vizPath, 'utf8');

  // The package is ESM, but viz-global.js is distributed as a classic UMD
  // script whose Node branch uses require() and __filename.
  const previousRequire = globals.require;
  const previousFilename = globals.__filename;
  globals.require = require;
  globals.__filename = vizPath;
  try {
    runInThisContext(vizSource, { filename: vizPath });
  } finally {
    restoreGlobal(globals, 'require', previousRequire);
    restoreGlobal(globals, '__filename', previousFilename);
  }

}

function installDomGlobals(globals: MutableGlobal): void {
  const { document, Element } = parseHTML('<!doctype html><html><body></body></html>');
  const createElement = document.createElement.bind(document);
  document.createElement = ((name: string, options?: ElementCreationOptions) =>
    name.toLowerCase() === 'canvas'
      ? createCanvas(1, 1)
      : createElement(name, options)) as typeof document.createElement;

  (Element.prototype as unknown as Record<string, unknown>).getBBox = function getBBox(
    this: Element,
  ) {
    const context = createCanvas(1, 1).getContext('2d');
    const fontSize = Number.parseFloat(this.getAttribute('font-size') ?? '14');
    const fontFamily = this.getAttribute('font-family') ?? 'sans-serif';
    const fontWeight = this.getAttribute('font-weight') ?? 'normal';
    context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    const metrics = context.measureText(this.textContent ?? '');
    return {
      x: 0,
      y: -metrics.actualBoundingBoxAscent,
      width: metrics.width,
      height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
    };
  };

  globals.window = globalThis;
  globals.document = document;
  globals.XMLSerializer = class XMLSerializer {
    serializeToString(node: { toString(): string }): string {
      return node.toString();
    }
  };
}

function restoreGlobal(
  globals: MutableGlobal,
  key: string,
  previous: unknown,
): void {
  if (previous === undefined) {
    delete globals[key];
  } else {
    globals[key] = previous;
  }
}
