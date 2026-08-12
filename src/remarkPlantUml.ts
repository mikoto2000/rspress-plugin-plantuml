import type { Code, Root } from 'mdast';
import type { Plugin } from 'unified';

export const remarkPlantUml: Plugin<[], Root> = () => tree => {
  transformChildren(tree);
};

function transformChildren(parent: { children?: unknown[] }): void {
  if (!parent.children) return;

  for (let index = 0; index < parent.children.length; index += 1) {
    const child = parent.children[index] as {
      type?: string;
      children?: unknown[];
    };
    if (child.type === 'code' && (child as Code).lang === 'plantuml') {
      const source = escapeHtmlAttribute((child as Code).value);
      parent.children[index] = {
        type: 'html',
        value:
          `<div class="rspress-plantuml" ` +
          `data-plantuml-source="${source}"></div>`,
      };
    } else {
      transformChildren(child);
    }
  }
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
