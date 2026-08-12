import { describe, expect, it } from 'vitest';
import { sanitizeSvg } from '../src/sanitizeSvg.js';

describe('sanitizeSvg', () => {
  it('serializes with outerHTML because browser SVG toString returns an object label', () => {
    const svg = {
      attributes: [],
      outerHTML: '<svg><text>diagram</text></svg>',
      querySelectorAll: () => [],
      toString: () => '[object SVGSVGElement]',
    };
    const documentObject = {
      createElement: () => ({
        innerHTML: '',
        querySelector: () => svg,
      }),
    } as unknown as Document;

    expect(sanitizeSvg('<svg />', documentObject)).toBe(
      '<svg><text>diagram</text></svg>',
    );
  });
});
