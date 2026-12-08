import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkRegistry } from './route.mjs';
import { rootDirectory } from './common.mjs';

const hub = fileURLToPath(new URL('..', import.meta.url));
const executable = process.argv[2];
if (!executable || !path.isAbsolute(executable) || process.argv.length > 4) {
  throw new Error('Pass the absolute path to an existing Codex executable, optionally followed by the installed workdir');
}
const workdir = process.argv[3] ? rootDirectory(process.argv[3]) : hub;
const scratch = path.join(hub, '.uiux-scratch');
mkdirSync(scratch, { recursive: true });
// 独立的 Codex home 避免加载用户配置或认证；此脚本只查本地 Skill 元数据，不发起模型回合。
const home = mkdtempSync(path.join(scratch, 'codex-home-'));
const child = spawn(executable, ['app-server', '--listen', 'stdio://'], {
  cwd: workdir, env: { ...process.env, CODEX_HOME: home }, windowsHide: true,
  stdio: ['pipe', 'pipe', 'pipe']
});
const output = readline.createInterface({ input: child.stdout });
let stderr = '';
child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
const send = (message) => child.stdin.write(`${JSON.stringify({jsonrpc: '2.0', ...message})}\n`);
try {
  const loaded = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(`Timed out reading Skill metadata: ${stderr}`)), 12000);
    const finish = (callback, result) => { clearTimeout(timer); callback(result); };
    child.once('error', (error) => finish(reject, error));
    child.stdin.on('error', (error) => finish(reject, error));
    child.once('exit', (code) => finish(reject, Error(`App server exited ${code}: ${stderr}`)));
    output.on('line', (msg) => {
      try {
        const response = JSON.parse(msg);
        if (response.error && [1, 2].includes(response.id)) throw Error(JSON.stringify(response.error));
        if (response.id === 1) {
          send({ method: 'initialized' });
          send({ id: 2, method: 'skills/list', params: { cwds: [workdir], forceReload: true } });
        }
        if (response.id === 2) finish(resolve, response.result.data);
      } catch (error) { finish(reject, error); }
    });
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'uiux-hub-local-smoke', version: '0.4.0' } } });
  });
  assert.equal(loaded.length, 1);
  const folder = path.join(workdir, '.agents', 'skills') + path.sep;
  assert.deepEqual(loaded[0].errors.filter(({ path: p }) => path.normalize(p).toLowerCase().startsWith(folder.toLowerCase())), []);
  const matching = loaded[0].skills.filter((s) => s.enabled && s.scope === 'repo' && path.normalize(s.path).toLowerCase().startsWith(folder.toLowerCase()));
  assert.deepEqual(matching.map((s) => s.name).sort(), checkRegistry().sort(), JSON.stringify(loaded[0]));
  console.log(`Discovered ${matching.length} enabled repository Skills in ${workdir} without a model turn.`);
} finally {
  output.close();
  child.stdin.end();
  child.kill();
}
