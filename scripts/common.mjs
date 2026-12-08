import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

export function rootDirectory(dir) {
  if (typeof dir !== 'string' || !dir.trim()) throw new Error('An explicit target directory is required');
  const root = realpathSync(dir);
  if (!lstatSync(root).isDirectory()) throw new Error('Target must be a directory');
  return root;
}

// 原版 Skill 单份保存在 Codex 发现目录；接入后 Hub 的脚本从 .uiux-hub 运行。
export function originalSkillRoot(bundleRoot) {
  const root = path.resolve(bundleRoot);
  return path.basename(root) === '.uiux-hub' ? path.dirname(root) : root;
}

export function relativeParts(relative) {
  if (typeof relative !== 'string' || relative.includes('\\') || relative.includes(':')) {
    throw new Error(`Expected a repo-relative path: ${relative}`);
  }
  const parts = relative.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || /[\x00-\x1f<>"|?*]|[. ]$/.test(part))) {
    throw new Error(`Expected a repo-relative path: ${relative}`);
  }
  return parts;
}

// 不跟随项目中间目录的符号链接或 Windows junction；扫描证据不能越出目标仓库。
export function scopedEntry(root, relative) {
  let file = root;
  for (const part of relativeParts(relative)) {
    file = path.join(file, part);
    try {
      const stat = lstatSync(file);
      if (stat.isSymbolicLink()) return { status: 'link', file };
    } catch (error) {
      if (['ENOENT', 'ENOTDIR'].includes(error.code)) return { status: 'missing', file };
      throw error;
    }
  }
  return { status: 'present', file, stat: lstatSync(file) };
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

export function readStdinJson() {
  return readJson(0);
}

export function cli(run) {
  try {
    const result = run();
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`uiux-hub: ${error.message}\n`);
    process.exitCode = 1;
  }
}
