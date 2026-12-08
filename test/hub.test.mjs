import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { readJson } from '../scripts/common.mjs';
import { apply, gaps, plan } from '../scripts/init.mjs';
import { checkRegistry, route, registry } from '../scripts/route.mjs';
import { scan } from '../scripts/scan.mjs';

const example = new URL('../examples/dashboard/', import.meta.url);
const proposal = () => readJson(new URL('../examples/pilots/dashboard-proposal.json', import.meta.url));
function fixture(t) {
  const scope = mkdtempSync(path.join(tmpdir(), 'uiux-hub-test-'));
  t.after(() => rmSync(scope, { recursive: true, force: true }));
  const dir = path.join(scope, 'dashboard');
  cpSync(example, dir, { recursive: true });
  return { scope, dir };
}

for (const [intent, status, expected] of [
  ['project-init', 'ready', ['uiux-project-init']],
  ['tiny-ui', 'ready', ['ui-implement']],
  ['new-page', 'ready', ['ui-design', 'ui-implement', 'ui-verify']],
  ['existing-ui', 'ready', ['ui-implement', 'ui-verify']],
  ['complex-ui', 'ready', ['ui-design', 'ui-implement', 'ui-review', 'ui-verify']],
  ['review-only', 'ready', ['ui-review']],
  ['verify-only', 'ready', ['ui-verify']],
  ['none', 'skip', []],
  ['unclear', 'clarify', []]
]) {
  test(`router: ${intent} uses a bounded workflow`, () => {
    const result = route({ intent, reason: 'Structured decision fixture' });
    assert.equal(result.status, status);
    assert.deepEqual(result.workflow.map(({ id }) => id), expected);
  });
}

test('router: adds a grounded review only to eligible UI tasks', () => {
  const result = route({ intent: 'existing-ui', reason: 'Selection changes', reviewEvidence: 'Focus must return to initiating row' });
  assert.deepEqual(result.workflow.map(({ id }) => id), ['ui-implement', 'ui-review', 'ui-verify']);
  assert.throws(() => route({ intent: 'tiny-ui', reason: 'Adjust radius', reviewEvidence: 'Not relevant' }), /only supplements/);
  assert.throws(() => route({ intent: 'none', reason: 'Backend', workflow: ['ui-design'] }), /supported intent/);
  assert.throws(() => route({ intent: 'toString', reason: 'Invalid' }), /supported intent/);
});

test('router: missing browser verification Skill blocks the plan', () => {
  const result = route({ intent: 'new-page', reason: 'New screen' }, ['ui-design', 'ui-implement']);
  assert.equal(result.status, 'blocked');
  assert.deepEqual(result.missing, ['ui-verify']);
  assert.deepEqual(result.workflow, []);
});

test('registry and mandatory frontmatter cover all actual Skills', () => {
  const found = readdirSync(new URL('../.agents/skills/', import.meta.url)).sort();
  assert.deepEqual(found, checkRegistry().sort());
  for (const [id, file] of Object.entries(registry.skills)) {
    const contents = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const header = contents.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
    assert.ok(header, `Missing YAML header for ${id}`);
    assert.equal(header.match(/^name: ([\w-]+)\r?$/m)?.[1], id);
    assert.match(header, /^description:\s+\S/m);
    // 带块状描述、钩子和附加元数据的原版由本机 Codex 发现探针验证实际解析。
  }
});

test('initializer: documented dashboard asks no questions versus a sparse project', () => {
  assert.deepEqual(gaps(proposal().assessment), { ask: [], deferred: ['density', 'motion'] });
  const uncovered = gaps({ facts: { positioning: { state: 'confirmed', value: 'Creative tool' } }, needs: ['devices'] });
  assert.deepEqual(uncovered.ask.map(({ key }) => key), ['audience', 'coreFlow', 'experience', 'devices']);
  assert.deepEqual(uncovered.deferred, ['density', 'motion']);
});

test('initializer: an existing documented fact is asked again only if conflicted', () => {
  const assessment = proposal().assessment;
  const result = gaps({ ...assessment, conflicts: { coreFlow: 'README and sponsor disagree' } });
  assert.deepEqual(result.ask.map(({ key }) => key), ['coreFlow']);
  assert.throws(() => gaps({ ...assessment, needs: null }), /needs/);
  assert.throws(() => gaps({ facts: { audience: { state: 'documented', value: 'Ops', source: '../facts.md' } } }), /repo-relative/);
});

test('initializer: preview only, reject changed proposal/target, then write exact approved artifacts', (t) => {
  const { dir, scope } = fixture(t);
  const p = proposal();
  const preview = plan(dir, p);
  assert.equal(preview.blocker, null);
  assert.ok(!existsSync(path.join(dir, 'docs')));
  assert.throws(() => apply(dir, { ...p, category: 'different' }, preview.fingerprint), /changed/);
  const other = path.join(scope, 'other');
  cpSync(example, other, { recursive: true });
  assert.throws(() => apply(other, p, preview.fingerprint), /changed/);
  assert.ok(!existsSync(path.join(dir, 'docs')));
  assert.ok(!existsSync(path.join(other, 'docs')));
  const result = apply(dir, p, preview.fingerprint);
  assert.deepEqual(result.written, preview.files);
  const profile = readJson(path.join(dir, result.written[0]));
  assert.equal(profile.facts.audience.value, 'Operations analysts');
  assert.deepEqual(profile.capabilities, p.capabilities);
  assert.match(readFileSync(path.join(dir, result.written[1]), 'utf8'), /Preserve focus/);
  assert.throws(() => apply(dir, p, preview.fingerprint), /already exists/);
});

test('initializer: preserve prior files and enforce read-only even with valid fingerprint', (t) => {
  const { dir } = fixture(t);
  const p = { ...proposal(), mode: 'read-only' };
  assert.throws(() => apply(dir, p, plan(dir, p).fingerprint), /Read-only/);
  assert.ok(!existsSync(path.join(dir, 'docs')));
  mkdirSync(path.join(dir, 'docs', 'uiux'), { recursive: true });
  const previous = path.join(dir, 'docs', 'uiux', 'design-guide.md');
  writeFileSync(previous, 'existing rules');
  assert.throws(() => apply(dir, proposal(), ''), /already exists/);
  assert.equal(readFileSync(previous, 'utf8'), 'existing rules');
});

test('initializer: rejects incomplete facts and missing evidence', (t) => {
  const { dir } = fixture(t);
  const p = proposal();
  p.assessment.facts.coreFlow = { state: 'unknown' };
  assert.throws(() => plan(dir, p), /coreFlow/);
  p.assessment.facts.coreFlow = { state: 'documented', value: 'Some claim', source: 'missing.md' };
  assert.throws(() => plan(dir, p), /not a regular in-target file/);
});

test('scanner: bounded monorepo app evidence; no secrets or dependency execution', (t) => {
  const { dir } = fixture(t);
  const app = path.join(dir, 'apps', 'web');
  mkdirSync(app, { recursive: true });
  writeFileSync(path.join(app, 'package.json'), '{"scripts":{"test":"do-not-run"},"dependencies":{"next":"1.0.0"}}');
  writeFileSync(path.join(app, '.env'), 'SECRET=undesired');
  const result = scan(dir, 'apps/web');
  assert.deepEqual(result.packages.next, { declared: '1.0.0', source: 'apps/web/package.json' });
  assert.doesNotMatch(JSON.stringify(result), /SECRET|do-not-run|\.env/);
  assert.throws(() => scan(dir, '../other'), /repo-relative/);
  assert.throws(() => scan(dir, 'N:/apps'), /repo-relative/);
});

test('linked paths are not scanned or written', (t) => {
  const { dir, scope } = fixture(t);
  const external = path.join(scope, 'other');
  mkdirSync(external);
  symlinkSync(external, path.join(dir, 'docs'), 'junction');
  assert.throws(() => scan(dir, 'docs'), /non-linked directory/);
  assert.throws(() => apply(dir, proposal(), ''), /not a normal directory/);
  assert.deepEqual(readdirSync(external), []);
});
