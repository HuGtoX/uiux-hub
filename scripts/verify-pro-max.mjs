import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { rootDirectory, scopedEntry } from './common.mjs';

const args = process.argv.slice(2);
if (args.length !== 2) throw Error('Usage: verify-pro-max.mjs <Hub or installed target directory> <Python 3 executable>');
const root = rootDirectory(args[0]);
const python = args[1];
const script = scopedEntry(root, '.agents/skills/ui-ux-pro-max/scripts/search.py');
assert.ok(script.stat?.isFile(), 'The original Pro Max entry is not installed');
const scratch = mkdtempSync(path.join(tmpdir(), 'uiux-pro-verify-'));
try {
  const run = (...options) => {
    const result = spawnSync(python, ['-B', script.file, ...options], {
      cwd: scratch, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const foundations = run('editorial blog', '--design-system', '-p', 'Hub Original Smoke', '--format', 'markdown');
  assert.match(foundations, /Design System: Hub Original Smoke/);
  assert.match(foundations, /Typography/i);
  const domain = JSON.parse(run('keyboard focus modal', '--domain', 'ux', '--json'));
  assert.equal(domain.domain, 'ux');
  assert.ok(domain.results.length > 0);
  const stack = JSON.parse(run('suspense streaming bundling', '--stack', 'nextjs', '--json'));
  assert.equal(stack.stack, 'nextjs');
  assert.ok(stack.results.length > 0);
  assert.deepEqual(readdirSync(scratch), [], 'Read-only commands should not produce output files');
  run('editorial blog', '--design-system', '-p', 'Hub Original Smoke', '--persist', '--tokens', 'css', '--preview', '--output-dir', scratch);
  const output = path.join(scratch, 'design-system', 'hub-original-smoke');
  assert.match(readFileSync(path.join(output, 'MASTER.md'), 'utf8'), /Hub Original Smoke/i);
  assert.ok(readFileSync(path.join(output, 'tokens.json'), 'utf8').includes('$value'));
  assert.match(readFileSync(path.join(output, 'tokens.css'), 'utf8'), /--/);
  assert.match(readFileSync(path.join(output, 'preview.html'), 'utf8'), /<html\b/i);
  assert.ok(!existsSync(path.join(path.dirname(script.file), '__pycache__')));
  console.log('Original Pro Max: design-system, UX search, Next.js guidance, and approved temp persistence (Markdown, tokens and HTML) passed.');
} finally {
  // 只清理由本次 mkdtemp 创建、位于系统临时目录内的唯一测试目录。
  const parent = path.resolve(tmpdir());
  const directory = path.resolve(scratch);
  if (path.dirname(directory) === parent && path.basename(directory).startsWith('uiux-pro-verify-')) rmSync(directory, { recursive: true, force: true });
}
