import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it, vi } from 'vitest';
import { remarkPlantUml } from '../src/remarkPlantUml.js';

async function transform(markdown: string, renderer: (source: string) => Promise<string>) {
  const processor = unified().use(remarkParse).use(remarkPlantUml, { renderer });
  const tree = processor.parse(markdown);
  return (await processor.run(tree, { path: 'docs/example.md' })) as Root;
}

describe('remarkPlantUml', () => {
  it('replaces a plantuml code block with inline SVG', async () => {
    const renderer = vi.fn(async () => 'data:image/png;base64,diagram');
    const tree = await transform('```plantuml\nAlice -> Bob\n```', renderer);

    expect(tree.children[0]).toEqual({
      type: 'html',
      value:
        '<img class="rspress-plantuml" src="data:image/png;base64,diagram" alt="PlantUML diagram" />',
    });
    expect(renderer).toHaveBeenCalledWith('Alice -> Bob');
  });

  it('leaves other fenced code blocks unchanged', async () => {
    const renderer = vi.fn(async () => 'data:image/png;base64,diagram');
    const tree = await transform('```java\nclass Example {}\n```', renderer);

    expect(tree.children[0]).toMatchObject({
      type: 'code',
      lang: 'java',
      value: 'class Example {}',
    });
    expect(renderer).not.toHaveBeenCalled();
  });

  it('renders every PlantUML block in a document', async () => {
    const renderer = vi.fn(async source => `data:image/png;base64,${source}`);
    const tree = await transform(
      '```plantuml\nfirst\n```\n\ntext\n\n```plantuml\nsecond\n```',
      renderer,
    );

    expect(tree.children.filter(node => node.type === 'html')).toHaveLength(2);
    expect(renderer).toHaveBeenCalledTimes(2);
  });

  it('adds the Markdown path and line when rendering fails', async () => {
    const renderer = vi.fn(async () => {
      throw new Error('syntax error');
    });

    await expect(transform('```plantuml\nbad\n```', renderer)).rejects.toThrow(
      /PlantUML rendering failed in .*docs[\\/]example\.md:1: syntax error/,
    );
  });
});
