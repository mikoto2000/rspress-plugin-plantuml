import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';
import { remarkPlantUml } from '../src/remarkPlantUml.js';

async function transform(markdown: string) {
  const processor = unified().use(remarkParse).use(remarkPlantUml);
  const tree = processor.parse(markdown);
  return (await processor.run(tree, { path: 'docs/example.md' })) as Root;
}

describe('remarkPlantUml', () => {
  it('replaces a plantuml code block with a client-rendered placeholder', async () => {
    const tree = await transform('```plantuml\nAlice -> Bob\n```');

    expect(tree.children[0]).toEqual({
      type: 'html',
      value: '<div class="rspress-plantuml" data-plantuml-source="Alice -&gt; Bob"></div>',
    });
  });

  it('leaves other fenced code blocks unchanged', async () => {
    const tree = await transform('```java\nclass Example {}\n```');

    expect(tree.children[0]).toMatchObject({
      type: 'code',
      lang: 'java',
      value: 'class Example {}',
    });
  });

  it('creates a placeholder for every PlantUML block in a document', async () => {
    const tree = await transform(
      '```plantuml\nfirst\n```\n\ntext\n\n```plantuml\nsecond\n```',
    );

    expect(tree.children.filter(node => node.type === 'html')).toHaveLength(2);
  });

  it('escapes source text before placing it in an HTML attribute', async () => {
    const tree = await transform('```plantuml\nA --> B: "<&\'"\n```');

    expect(tree.children[0]).toEqual({
      type: 'html',
      value:
        '<div class="rspress-plantuml" data-plantuml-source="A --&gt; B: &quot;&lt;&amp;&#39;&quot;"></div>',
    });
  });
});
