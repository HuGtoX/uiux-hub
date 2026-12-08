import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { install } from '../scripts/install-project.mjs';
import { route } from '../scripts/route.mjs';
import { checkUpstreams } from '../scripts/verify-upstreams.mjs';

const hub = fileURLToPath(new URL('..', import.meta.url));
function temp(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'uiux-bundle-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Pro Max research is chosen before implementation, without inserting any legacy adapter', () => {
  const result = route({ intent: 'new-page', reason: 'Form screen',
    focus: { kind: 'design-research', evidence: 'Unresolved accessibility guidance for complex form feedback' } });
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.workflow.map(({ id }) => id), ['ui-design', 'ui-ux-pro-max', 'ui-implement', 'ui-verify']);

});

for (const [intent, kind, ids] of [
  ['new-page', 'visual-direction', ['ui-design', 'design-taste-frontend', 'ui-implement', 'ui-verify']],
  ['review-only', 'visual-critique', ['impeccable']],
  ['complex-ui', 'motion-design', ['ui-design', 'animate', 'ui-implement', 'ui-review', 'ui-verify']],
  ['review-only', 'motion-critique', ['review-animations']],
  ['complex-ui', 'motion-critique', ['ui-design', 'ui-implement', 'review-animations', 'ui-verify']]
]) {
  test(`original ${kind} selects one upstream, with no duplicate generic review`, () => {
    const result = route({ intent, reason: 'Task', focus: { kind, evidence: 'User asked for specialized outcome' } });
    assert.deepEqual(result.workflow.map(({ id }) => id), ids);
    const [entry] = result.workflow.filter(({ original }) => original);
    assert.ok(entry?.file.startsWith(hub));
    assert.ok(entry?.runtime);
  });
}

test('small edits, skipped requests, ambiguous scope and read-only review cannot select Pro Max as a default', () => {
  for (const intent of ['none', 'unclear', 'tiny-ui', 'review-only', 'verify-only']) {
    assert.throws(() => route({ intent, reason: 'Scope', focus: {kind: 'design-research', evidence: 'Out of scope'} }), /not allowed/);
  }
  assert.throws(() => route({ intent: 'new-page', reason: 'Scope', focus: ['visual-baseline', 'design-research'] }), /one registered focus/);
  assert.throws(() => route({ intent: 'new-page', reason: 'Scope', focus: {kind: 'design-research', evidence: ' '} }), /concrete evidence/);
});

test('missing upstream Skill blocks rather than silently falling back to a partial substitute', () => {
  const decision = { intent: 'project-init', reason: 'Set up design', focus: {kind: 'visual-baseline', evidence: 'No approved tokens'} };
  const blocked = route(decision, ['uiux-project-init']);
  assert.equal(blocked.status, 'blocked');
  assert.deepEqual(blocked.missing, ['ui-ux-pro-max']);
  assert.deepEqual(blocked.workflow, []);
});

test('original Pro Max routes to the unchanged upstream entry and identifies Python', () => {
  const decision = { intent: 'project-init', reason: 'New project', focus: {kind: 'visual-baseline', evidence: 'No approved design tokens'} };
  const [_, pro] = route(decision).workflow;
  assert.deepEqual(pro, { id: 'ui-ux-pro-max', original: true, runtime: 'Python 3',
    file: path.join(hub, '.agents/skills/ui-ux-pro-max/SKILL.md') });
  assert.deepEqual(route({ intent: 'project-init', reason: 'Reuse established design tokens' }).workflow.map(({ id }) => id), ['uiux-project-init']);
});

test('one GixySpace install copies pinned local payload and independent Codex entrypoints without editing AGENTS or packages', async (t) => {
  const dir = path.join(temp(t), 'GixySpace');
  mkdirSync(path.join(dir, '.agents', 'skills', 'unrelated'), { recursive: true });
  const packageFile = path.join(dir, 'package.json');
  const projectRules = path.join(dir, 'AGENTS.md');
  writeFileSync(packageFile, '{"name":"untouched"}');
  writeFileSync(projectRules, 'Existing user rules');
  const executable = path.join(hub, 'scripts', 'cli.mjs');
  const preview = JSON.parse(execFileSync(process.execPath, [executable, 'init'], { cwd: dir, encoding: 'utf8' }));
  assert.equal(preview.mode, 'dry-run');
  assert.equal(preview.target, dir);
  assert.equal(existsSync(path.join(dir, '.uiux-hub')), false);
  assert.equal(existsSync(path.join(dir, '.agents/skills/ui-design')), false);
  const installedBundle = JSON.parse(execFileSync(process.execPath, [executable, 'init', '--apply'], { cwd: dir, encoding: 'utf8' }));
  assert.equal(installedBundle.mode, 'installed');
  const { skills } = installedBundle;
  assert.equal(skills.length, 11);
  const proEntry = '.agents/skills/ui-ux-pro-max/SKILL.md';
  const originals = checkUpstreams();
  assert.deepEqual(originals.flatMap(({ skills }) => skills).sort(),
    ['animate', 'design-taste-frontend', 'impeccable', 'review-animations', 'ui-ux-pro-max']);
  for (const id of ['uiux-pro-max', 'uiux-taste', 'uiux-impeccable', 'uiux-emil-animate', 'uiux-emil-review']) {
    assert.ok(!existsSync(path.join(dir, '.agents', 'skills', id)));
  }
  const originalEntries = new Set(originals.flatMap(({ skills }) => skills.map((id) => `.agents/skills/${id}/SKILL.md`)));
  for (const entry of originalEntries) assert.ok(!existsSync(path.join(dir, '.uiux-hub', entry)));
  for (const group of originals) {
    for (const rel of group.files.filter((rel) => rel.endsWith('/SKILL.md') || rel.endsWith('impeccable.exe'))) {
      assert.deepEqual(readFileSync(path.join(dir, rel)), readFileSync(path.join(hub, rel)));
    }
  }
  assert.ok(!existsSync(path.join(dir, '.uiux-hub/scripts/pro-catalog.mjs')));
  for (const rel of skills.filter((entry) => !originalEntries.has(entry))) {
    const visible = readFileSync(path.join(dir, rel), 'utf8');
    assert.ok(visible.includes(`../../../.uiux-hub/${rel}`));
    assert.ok(existsSync(path.join(dir, '.uiux-hub', rel)));
  }
  assert.equal(readFileSync(packageFile, 'utf8'), '{"name":"untouched"}');
  assert.equal(readFileSync(projectRules, 'utf8'), 'Existing user rules');
  assert.ok(existsSync(path.join(dir, '.agents/skills/unrelated')));
  assert.equal(checkUpstreams(path.join(dir, '.uiux-hub')).length, 5);
  const installed = await import(pathToFileURL(path.join(dir, '.uiux-hub/scripts/route.mjs')));
  const [_, entry] = installed.route({ intent: 'project-init', reason: 'Missing baseline',
    focus: { kind: 'visual-baseline', evidence: 'New project' } }).workflow;
  assert.equal(entry.file, path.join(dir, proEntry));
  assert.equal(entry.runtime, 'Python 3');
  assert.ok(!existsSync(path.join(dir, '.taste-skill')));
  assert.ok(!existsSync(path.join(dir, 'DESIGN.md')));
  assert.throws(() => install(dir, true), /Refusing to overwrite/);
  writeFileSync(path.join(dir, '.agents/skills/ui-ux-pro-max/data/products.csv'), 'tampered copy');
  assert.throws(() => checkUpstreams(path.join(dir, '.uiux-hub')), /checksum mismatch/);
});

test('preflight rejects collisions, linked destinations and the Hub source', (t) => {
  const dir = temp(t);
  const existing = path.join(dir, '.agents', 'skills', 'ui-design');
  mkdirSync(existing, { recursive: true });
  writeFileSync(path.join(existing, 'SKILL.md'), 'my skill');
  assert.throws(() => install(dir, true), /ui-design/);
  assert.equal(existsSync(path.join(dir, '.uiux-hub')), false);
  assert.equal(readFileSync(path.join(existing, 'SKILL.md'), 'utf8'), 'my skill');
  const other = temp(t);
  symlinkSync(path.join(dir, '.agents'), path.join(other, '.agents'), 'junction');
  assert.throws(() => install(other, true), /Not a normal directory/);
  assert.ok(!existsSync(path.join(other, '.uiux-hub')));
  assert.throws(() => install(hub, true), /Hub source is not an installation target/);
  assert.throws(() => install(path.join(hub, 'examples'), true), /Hub source is not an installation target/);
});


test('legacy adapter is a collision, not a second Pro Max entry', (t) => {
  const dir = temp(t);
  mkdirSync(path.join(dir, '.agents/skills/uiux-pro-max'), { recursive: true });
  assert.throws(() => install(dir, true), /uiux-pro-max/);
  assert.ok(!existsSync(path.join(dir, '.uiux-hub')));
});
