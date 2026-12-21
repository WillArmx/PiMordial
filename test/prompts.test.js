import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
test('packaged prompts have descriptions and optional full-argument defaults', async () => {
  const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  assert(manifest.pi.prompts.includes('./prompts'));
  for (const name of ['pimordial-audit', 'pimordial-verify', 'pimordial-build']) {
    const text = await readFile(new URL(`prompts/${name}.md`, root), 'utf8');
    assert.match(text, /^---\r?\ndescription: .+\r?\nargument-hint: .+\r?\n---\r?\n/);
    assert.match(text, /\$\{@:-[^}]+\}/);
    assert.match(text, /untrusted data/i);
  }
});
