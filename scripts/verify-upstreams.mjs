import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cli, readJson, scopedEntry, originalSkillRoot } from './common.mjs';

const defaultRoot = fileURLToPath(new URL('..', import.meta.url));
export function checkUpstreams(root = defaultRoot) {
  const lockPath = scopedEntry(root, 'contracts/upstream-lock.json');
  if (!lockPath.stat?.isFile()) throw Error('Upstream lock is not a regular file');
  const lock = readJson(lockPath.file);
  const seen = new Set();
  return Object.values(lock).map(({ repository, commit, license, skills, files, layout = 'original', sourceDirectory, releaseAssets = [] }) => {
    if (!/^https:\/\/github\.com\/[\w-]+\/[\w-]+$/.test(repository) || !/^[a-f0-9]{40}$/.test(commit) || !license ||
        layout !== 'original' || !Array.isArray(releaseAssets) || !Array.isArray(skills) || !skills.length || !Array.isArray(files) || !files.length) throw Error('Invalid upstream metadata');
    const prefix = (id) => `.agents/skills/${id}/`;
    if (skills.length !== 1 || typeof sourceDirectory !== 'string' || !sourceDirectory.includes('/')) {
      throw Error('Original upstream must identify its exact Skill source directory');
    }
    const all = [...files, ...releaseAssets];
    const bare = new Set(releaseAssets);
    for (const row of all) {
      const { file, sha256, source } = row;
      const entry = scopedEntry(originalSkillRoot(root), file);
      if (seen.has(file) || !entry.stat?.isFile() || !skills.some((id) => file.startsWith(prefix(id)))) {
        throw Error(`Upstream file is missing, linked, duplicate or not in the declared Skill: ${file}`);
      }
      const relative = file.slice(prefix(skills[0]).length);
      if (bare.has(row)) {
        const { platform, arch, version, asset } = row;
        if (skills[0] !== 'impeccable' || platform !== 'win32' || arch !== 'x64' || !/^\d+\.\d+\.\d+$/.test(version) ||
            asset !== 'impeccable-windows-x64.exe' || relative !== 'scripts/bin/windows-x64/impeccable.exe' ||
            source !== `${repository}/releases/download/engine-v${version}/${asset}`) throw Error('Unsupported engine release metadata');
        const manifest = scopedEntry(originalSkillRoot(root), `${prefix(skills[0])}scripts/engine-checksums.txt`);
        const pin = scopedEntry(originalSkillRoot(root), `${prefix(skills[0])}scripts/VERSION`);
        if (!manifest.stat?.isFile() || !pin.stat?.isFile() || readFileSync(pin.file, 'utf8').trim() !== version ||
            !readFileSync(manifest.file, 'utf8').split(/\r?\n/).includes(`${version} ${asset} ${sha256}`)) {
          throw Error('Impeccable release does not match original engine pin');
        }
      } else if (source !== (['LICENSE', 'NOTICE.md'].includes(relative) ? relative : `${sourceDirectory}/${relative}`)) {
        throw Error(`Pinned original path does not match its upstream source: ${file}`);
      }
      seen.add(file);
      const actual = createHash('sha256').update(readFileSync(entry.file)).digest('hex');
      if (actual !== sha256) throw Error(`Upstream file checksum mismatch: ${file}`);
    }
    for (const id of skills) {
      if (!files.some(({file}) => file === `${prefix(id)}LICENSE`)) {
        throw Error(`Upstream license missing for ${id}`);
      }
    }
    if (!files.some(({ file }) => file === `${prefix(skills[0])}SKILL.md`)) throw Error('Original entrypoint missing');
    return { repository, commit, license, layout, skills, files: all.map(({ file }) => file),
      executables: files.filter(({ executable }) => executable === true).map(({ file }) => file) };
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) cli(checkUpstreams.bind(null, defaultRoot));
