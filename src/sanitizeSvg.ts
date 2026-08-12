import { parseHTML } from 'linkedom';

const blockedElements = 'script, foreignObject, iframe, object, embed';
const urlAttributes = new Set(['href', 'xlink:href', 'src']);

export function sanitizeSvg(svgSource: string): string {
  const { document } = parseHTML(svgSource);
  const svg = document.querySelector('svg');
  if (!svg) {
    throw new Error('PlantUML renderer returned content without an SVG element');
  }

  for (const element of svg.querySelectorAll(blockedElements)) {
    element.remove();
  }

  for (const element of [svg, ...svg.querySelectorAll('*')]) {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
      if (
        name.startsWith('on') ||
        (urlAttributes.has(name) && /^(?:javascript|data|vbscript):/.test(value)) ||
        (name === 'style' && /(?:javascript|expression\s*\()/i.test(value))
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  }

  return svg.toString();
}
