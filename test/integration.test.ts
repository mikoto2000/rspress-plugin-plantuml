import { execFile } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const fixtureRoot = new URL('./fixtures/site/', import.meta.url);
const outputDirectory = new URL('./doc_build/', fixtureRoot);

beforeAll(async () => {
  await execFileAsync(
    process.execPath,
    ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'],
    { cwd: new URL('../', import.meta.url), timeout: 30_000 },
  );
});

afterAll(async () => {
  await rm(outputDirectory, { recursive: true, force: true });
});

describe('Rspress integration', () => {
  it('builds PlantUML blocks as client placeholders and preserves ordinary code', async () => {
    await execFileAsync(
      process.execPath,
      [
        '../../../node_modules/@rspress/core/bin/rspress.js',
        'build',
        'docs',
        '--config',
        'rspress.config.ts',
      ],
      { cwd: fixtureRoot, timeout: 120_000 },
    );

    const html = await readFile(new URL('./index.html', outputDirectory), 'utf8');

    expect(html.match(/class="rspress-plantuml"/g)).toHaveLength(2);
    expect(html).toMatch(/class="rspress-plantuml" data-plantuml-source=/);
    expect(html).not.toMatch(/class="rspress-plantuml"><svg[\s>]/);
    expect(html).toContain('First diagram');
    expect(html).toContain('Second diagram');
    expect(html).toContain('OrdinaryCodeBlock');
  }, 120_000);
});
