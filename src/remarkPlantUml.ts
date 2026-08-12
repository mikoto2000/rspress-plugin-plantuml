import type { Code, Root } from 'mdast';
import type { Plugin } from 'unified';
import type { VFile } from 'vfile';

export interface RemarkPlantUmlOptions {
  renderer?: (source: string) => Promise<string>;
}

export const remarkPlantUml: Plugin<[RemarkPlantUmlOptions?], Root> = options => {
  const render = options?.renderer ?? defaultRenderer;

  return async (tree, file) => {
    await transformChildren(tree, file, render);
  };
};

async function defaultRenderer(source: string): Promise<string> {
  // Rspress also analyzes its config graph for browser builds. Keeping this
  // Node-only module external prevents Canvas and node:* modules from leaking
  // into the client bundle; the transformer itself only runs during MDX build.
  const { renderPlantUml } = await import(
    /* webpackIgnore: true */ './renderer.js'
  );
  return renderPlantUml(source);
}

async function transformChildren(
  parent: { children?: unknown[] },
  file: VFile,
  render: (source: string) => Promise<string>,
): Promise<void> {
  if (!parent.children) return;

  for (let index = 0; index < parent.children.length; index += 1) {
    const child = parent.children[index] as {
      type?: string;
      children?: unknown[];
      position?: { start?: { line?: number } };
    };
    if (child.type === 'code' && (child as Code).lang === 'plantuml') {
      const code = child as Code;
      try {
        const dataUrl = await render(code.value);
        parent.children[index] = {
          type: 'html',
          value: `<img class="rspress-plantuml" src="${dataUrl}" alt="PlantUML diagram" />`,
        };
      } catch (error) {
        const location = formatLocation(file, code);
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`PlantUML rendering failed${location}: ${detail}`, {
          cause: error,
        });
      }
    } else {
      await transformChildren(child, file, render);
    }
  }
}

function formatLocation(file: VFile, node: Code): string {
  const path = file.path || file.history[0];
  const line = node.position?.start.line;
  if (path && line) return ` in ${path}:${line}`;
  if (path) return ` in ${path}`;
  if (line) return ` at line ${line}`;
  return '';
}
