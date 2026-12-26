import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('no DSH host version restriction', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.engines?.dsh, undefined);
  for (const [name, range] of Object.entries(pkg.peerDependencies ?? {})) {
    if (/^@deepseek-ai\/dsh(?:-|$)/.test(name)) assert.equal(range, '*', name);
  }
});
