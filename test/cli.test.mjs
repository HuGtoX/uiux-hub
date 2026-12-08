import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const executable = fileURLToPath(new URL(`../${manifest.bin['uiux-hub']}`, import.meta.url));

function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'uiux-cli-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(args, cwd) {
  const result = spawnSync(process.execPath, [executable, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

test('npm executable exposes help and the package version without writing files', (t) => {
  const cwd = fixture(t);
  assert.ok(readFileSync(executable, 'utf8').startsWith('#!/usr/bin/env node\n'));
  for (const args of [[], ['--help'], ['-h'], ['init', '--help']]) {
    const result = run(args, cwd);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Usage: uiux-hub init/);
    assert.match(result.stdout, /--apply/);
  }
  for (const flag of ['--version', '-v']) {
    const result = run([flag], cwd);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), manifest.version);
  }
  assert.deepEqual(readdirSync(cwd), []);
});

test('init previews an explicit target with spaces without modifying it', (t) => {
  const cwd = fixture(t);
  const target = path.join(cwd, 'my project');
  mkdirSync(target);
  const result = run(['init', target], cwd);
  assert.equal(result.status, 0, result.stderr);
  const preview = JSON.parse(result.stdout);
  assert.equal(preview.mode, 'dry-run');
  assert.equal(preview.target, target);
  assert.equal(preview.skills.length, 11);
  assert.deepEqual(readdirSync(target), []);
});

test('init reports invalid commands, options and target paths without installing', (t) => {
  const cwd = fixture(t);
  for (const args of [
    ['unknown'],
    ['init', '--force'],
    ['init', '--apply=false'],
    ['init', cwd, cwd],
    ['init', path.join(cwd, 'missing'), '--apply']
  ]) {
    const result = run(args, cwd);
    assert.equal(result.status, 1, `${args.join(' ')}\n${result.stdout}`);
    assert.match(result.stderr, /uiux-hub:/);
    assert.equal(result.stdout, '');
  }
  assert.equal(existsSync(path.join(cwd, '.uiux-hub')), false);
  assert.deepEqual(readdirSync(cwd), []);
});
