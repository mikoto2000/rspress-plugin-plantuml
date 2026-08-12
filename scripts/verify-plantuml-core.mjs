import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { runInThisContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { createCanvas } from '@napi-rs/canvas';

const require = createRequire(import.meta.url);
const vizPath = require.resolve('@plantuml/core/viz-global.js');
const vizSource = await readFile(vizPath, 'utf8');

// viz-global.js is a classic-script UMD bundle despite the package being ESM.
globalThis.require = require;
globalThis.__filename = vizPath;
globalThis.window = globalThis;
try {
  runInThisContext(vizSource, { filename: vizPath });
} finally {
  delete globalThis.require;
  delete globalThis.__filename;
}

const { document, Element } = parseHTML('<!doctype html><html><body></body></html>');
const createElement = document.createElement.bind(document);
document.createElement = (name, options) =>
  name.toLowerCase() === 'canvas' ? createCanvas(1, 1) : createElement(name, options);
Element.prototype.getBBox = function () {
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
globalThis.document = document;
globalThis.XMLSerializer = class XMLSerializer {
  serializeToString(node) {
    return node.toString();
  }
};

import { renderToString } from '@plantuml/core';

const source = `@startuml
Alice -> Bob: Hello
@enduml`;

const svg = await new Promise((resolve, reject) => {
  renderToString(source.split('\n'), resolve, reject);
});

if (typeof svg !== 'string' || !svg.includes('<svg')) {
  throw new Error('Expected @plantuml/core to produce an SVG string');
}

console.log(`Rendered ${svg.length} characters of SVG with @plantuml/core`);
