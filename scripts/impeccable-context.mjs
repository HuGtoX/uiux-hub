import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli, originalSkillRoot, readJson, rootDirectory, scopedEntry } from './common.mjs';

const hub = fileURLToPath(new URL('..', import.meta.url));

cli(() => {
  const [target, ...args] = process.argv.slice(2);
  const version = args.length === 1 && args[0] === '--version';
  const context = args.length === 3 && args[0] === 'context' && args[1] === '--target';
  if (!target || (!version && !context)) throw Error('Usage: impeccable-context.mjs <project> --version | context --target <repo-relative-file>');
  const cwd = rootDirectory(target);
  if (context && !scopedEntry(cwd, args[2]).stat?.isFile()) throw Error('Context target must be an existing file inside the project');
  const source = readJson(new URL('../contracts/upstream-lock.json', import.meta.url)).impeccable;
  const asset = source.releaseAssets.find((row) => row.platform === process.platform && row.arch === process.arch);
  if (!asset) throw Error('No bundled Impeccable engine for this OS/architecture; prepare the pinned official binary separately');
  const location = originalSkillRoot(hub);
  const engine = scopedEntry(location, asset.file);
  if (!engine.stat?.isFile() || createHash('sha256').update(readFileSync(engine.file)).digest('hex') !== asset.sha256) {
    throw Error('Impeccable engine is missing or altered; no automatic download was attempted');
  }
  const parent = path.resolve(tmpdir());
  const home = mkdtempSync(path.join(parent, 'uiux-impeccable-'));
  try {
    // 只设置子进程环境：保留官方引擎及输出，隔离配置并禁用遥测、更新检查及账户同步。
    const env = { ...process.env, IMPECCABLE_HOME: home,
      IMPECCABLE_SKILL_DIR: path.join(location, '.agents/skills/impeccable'),
      IMPECCABLE_SELF: engine.file, DO_NOT_TRACK: '1', IMPECCABLE_NO_TELEMETRY: '1', IMPECCABLE_NO_UPDATE_CHECK: '1',
      IMPECCABLE_NO_TASTE: '1', IMPECCABLE_NO_SWITCH_SYNC: '1', IMPECCABLE_NO_SIGN_IN_OFFER: '1',
      IMPECCABLE_NO_STALENESS_CHECK: '1', IMPECCABLE_NO_BROWSER: '1' };
    const result = spawnSync(engine.file, args, { cwd, env, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024, windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(`Impeccable returned ${result.status}: ${result.stderr.trim()}`);
    return { command: args[0], stdout: result.stdout, stderr: result.stderr };
  } finally {
    const resolved = path.resolve(home);
    if (path.dirname(resolved) === parent && path.basename(resolved).startsWith('uiux-impeccable-')) {
      rmSync(resolved, { recursive: true, force: true });
    }
  }
});
