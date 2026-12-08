import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cli, rootDirectory, scopedEntry } from './common.mjs';
import { checkRegistry, registry } from './route.mjs';
import { checkUpstreams } from './verify-upstreams.mjs';

const source = rootDirectory(fileURLToPath(new URL('..', import.meta.url)));
const runtime = ['common.mjs', 'route.mjs', 'scan.mjs', 'init.mjs', 'verify-upstreams.mjs', 'impeccable-context.mjs'];
const payload = '.uiux-hub';

function frontmatter(contents, id) {
  const header = contents.toString('utf8').replace(/^\uFEFF/, '')
    .match(/^---\r?\nname: ([\w-]+)\r?\ndescription: ([^\r\n]+)\r?\n---/);
  if (!header || header[1] !== id) throw Error(`Missing expected Skill frontmatter: ${id}`);
  return header[0];
}

function sourceFiles() {
  const upstreams = checkUpstreams(source);
  const ids = checkRegistry();
  const originals = new Map(upstreams.filter(({ layout }) => layout === 'original')
    .flatMap(({ skills, files }) => skills.map((id) => [id, files])));
  if (JSON.stringify([...originals.keys()].sort()) !== JSON.stringify(Object.keys(registry.originalSkills).sort())) {
    throw Error('Original Skill registry does not match the upstream lock');
  }
  const nativePaths = new Set([...originals.values()].flat());
  const executables = new Set(upstreams.flatMap((entry) => entry.executables));
  const entrypoints = ids.map((id) => registry.skills[id]);
  const paths = [...new Set([...entrypoints, ...upstreams.flatMap(({ files }) => files),
    ...runtime.map((p) => `scripts/${p}`), 'contracts/registry.json', 'contracts/upstream-lock.json',
    'README.md', 'docs/contracts.md', 'docs/bundle.md', 'docs/acceptance.md', 'examples/pilots/dashboard-proposal.json'])];
  const read = (rel) => {
    const entry = scopedEntry(source, rel);
    if (!entry.stat?.isFile()) throw Error(`Not a regular bundle file: ${rel}`);
    return readFileSync(entry.file);
  };
  const files = new Map(paths.filter((rel) => !nativePaths.has(rel)).map((rel) => [rel, read(rel)]));
  // 不给原版套包装入口，也不重复复制整个 Skill；原目录由 Codex 直接发现。
  const visible = new Map([...nativePaths].map((rel) => [rel, read(rel)]));
  for (const id of ids) {
    if (originals.has(id)) continue;
    const rel = registry.skills[id];
    const content = `${frontmatter(files.get(rel), id)}\n\n` +
      `Read the full [installed Hub Skill](../../../${payload}/${rel}) now and follow it. ` +
      `Resolve its references relative to its own file and run Hub commands from the target project's \`${payload}\` directory. ` +
      `The project root remains the task target; use absolute arguments when invoking scripts from the payload. ` +
      'This bundle does not change project scope or authorization.\n';
    visible.set(rel, content);
  }
  return { files, visible, entrypoints, originalFileCount: nativePaths.size, executables };
}

function requireAbsent(root, rel) {
  if (scopedEntry(root, rel).status !== 'missing') throw Error(`Refusing to overwrite existing or linked path: ${rel}`);
}

function ensureDirs(root, rel) {
  const dirs = rel.split('/');
  for (let i = 1; i <= dirs.length; i++) {
    const partial = dirs.slice(0, i).join('/');
    const entry = scopedEntry(root, partial);
    if (entry.status === 'missing') mkdirSync(path.join(root, partial));
    else if (!entry.stat?.isDirectory()) throw Error(`Cannot write through a non-directory or link: ${partial}`);
  }
}

export function install(target, apply = false) {
  const root = rootDirectory(target);
  const sourcePath = source.toLowerCase();
  const targetPath = root.toLowerCase();
  if ((targetPath === sourcePath || targetPath.startsWith(`${sourcePath}${path.sep}`)) &&
    !targetPath.startsWith(`${sourcePath}${path.sep}.uiux-scratch${path.sep}`)) {
    throw Error('Select a separate target project; the Hub source is not an installation target');
  }
  const { files, visible, entrypoints, originalFileCount, executables } = sourceFiles();
  requireAbsent(root, payload);
  for (const parent of ['.agents', '.agents/skills']) {
    const existing = scopedEntry(root, parent);
    if (existing.status !== 'missing' && !existing.stat?.isDirectory()) throw Error(`Not a normal directory: ${parent}`);
  }
  for (const rel of entrypoints) requireAbsent(root, path.posix.dirname(rel));
  // 防止旧简化入口和原版在同一个项目里被同时发现。
  for (const id of ['uiux-pro-max', 'uiux-taste', 'uiux-impeccable', 'uiux-emil-animate', 'uiux-emil-review']) {
    requireAbsent(root, `.agents/skills/${id}`);
  }
  const result = { target: root, mode: apply ? 'installed' : 'dry-run', payload, skills: entrypoints, payloadFileCount: files.size, originalFileCount, originalSkills: registry.originalSkills };
  if (!apply) return result;
  // 本次只做首次接入：先写载荷，再公开入口，绝不合并或覆盖项目原有文件。
  mkdirSync(path.join(root, payload));
  try {
    for (const [rel, bytes] of [...[...files].map(([rel, data]) => [`${payload}/${rel}`, data]), ...visible]) {
      ensureDirs(root, path.posix.dirname(rel));
      const filename = path.join(root, rel);
      if (!lstatSync(path.dirname(filename)).isDirectory()) throw Error('Destination directory changed');
      writeFileSync(filename, bytes, { flag: 'wx', mode: executables.has(rel) ? 0o755 : 0o644 });
    }
  } catch (error) {
    throw Error(`Installation stopped. Check ${payload} and the listed Skill directories before retrying: ${error.message}`);
  }
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  cli(() => {
    const [target, flag, ...rest] = process.argv.slice(2);
    if (!target || rest.length || (flag !== undefined && flag !== '--apply')) throw Error('Usage: install-project.mjs <existing target directory> [--apply]');
    return install(target, flag === '--apply');
  });
}
