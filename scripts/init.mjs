import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cli, readJson, rootDirectory, scopedEntry, relativeParts } from './common.mjs';

const states = new Set(['documented', 'confirmed', 'unknown']);
const baseQuestions = {
  positioning: '这个产品在帮用户完成什么？',
  audience: '首要服务哪类使用者？',
  coreFlow: '首轮最需要做顺的是哪条操作路径？',
  experience: '这条路径更重视哪种体验？有什么必须保留的风格或交互约束？'
};
const optional = {
  density: '现有信息密度要保留，还是需要为主要任务调整？',
  motion: '关键反馈中哪些需要动效，哪些应保持静止？',
  devices: '当前交付必须覆盖哪些设备或视口？'
};
const known = (text) => typeof text === 'string' && text.trim().length > 0;
const record = (value) => value && typeof value === 'object' && !Array.isArray(value);
const fail = (m) => { throw new Error(m); };

export function gaps(assessment) {
  if (!record(assessment) || !record(assessment.facts)) fail('Expected assessment.facts');
  const keys = [...Object.keys(baseQuestions), ...Object.keys(optional)];
  for (const [key, fact] of Object.entries(assessment.facts)) {
    if (!keys.includes(key) || !record(fact) || !states.has(fact.state)) fail(`Invalid fact: ${key}`);
    if (fact.state !== 'unknown' && !known(fact.value)) fail(`Missing value: ${key}`);
    if (fact.state === 'documented') relativeParts(fact.source);
  }
  const needs = Object.hasOwn(assessment, 'needs') ? assessment.needs : [];
  if (!Array.isArray(needs) || new Set(needs).size !== needs.length || needs.some((n) => !Object.hasOwn(optional, n))) {
    fail('needs must contain only distinct supported conditional topics');
  }
  const conflicts = Object.hasOwn(assessment, 'conflicts') ? assessment.conflicts : {};
  if (!record(conflicts) || Object.entries(conflicts).some(([key, value]) => !keys.includes(key) || !known(value))) {
    fail('conflicts must map known topics to short descriptions');
  }
  const wanted = [...Object.keys(baseQuestions), ...needs, ...Object.keys(conflicts)];
  const unknown = (key) => !assessment.facts[key] || assessment.facts[key].state === 'unknown';
  const ask = [...new Set(wanted)].filter((key) => unknown(key) || Object.hasOwn(conflicts, key)).map((key) => ({
    key, question: conflicts[key] ? `资料有冲突：${conflicts[key]}。这次以什么为准？` : baseQuestions[key] ?? optional[key]
  }));
  return { ask, deferred: Object.keys(optional).filter((key) => unknown(key) && !wanted.includes(key)) };
}

const output = 'docs/uiux';
const files = [`${output}/project-profile.json`, `${output}/design-guide.md`];

export function plan(target, proposal) {
  const root = rootDirectory(target);
  if (!record(proposal) || proposal.schemaVersion !== 1 || !['read-only', 'write-proposed'].includes(proposal.mode) ||
      !known(proposal.project) || !known(proposal.category) || !Array.isArray(proposal.decisions) || !proposal.decisions.length ||
      !Array.isArray(proposal.checks) || !proposal.checks.length || !proposal.checks.every(known)) fail('Invalid project proposal');
  const dispositions = ['reuse', 'prepare', 'defer'];
  if (!Array.isArray(proposal.capabilities) || !proposal.capabilities.length || proposal.capabilities.some((item) =>
    !record(item) || !known(item.name) || !dispositions.includes(item.disposition) || !known(item.why))) fail('Invalid capability plan');
  if (new Set(proposal.capabilities.map(({ name }) => name.trim().toLowerCase())).size !== proposal.capabilities.length) {
    fail('Capability names must be distinct');
  }
  const pending = gaps(proposal.assessment);
  if (pending.ask.length) fail(`Resolve proposal questions before preview: ${pending.ask.map(({ key }) => key).join(', ')}`);
  const sources = new Set(Object.values(proposal.assessment.facts)
    .filter((fact) => fact.state === 'documented').map((fact) => fact.source));
  for (const decision of proposal.decisions) {
    if (!record(decision) || !known(decision.title) || !known(decision.rule) || !known(decision.why)) fail('Invalid design decision');
    if (Object.hasOwn(decision, 'source')) sources.add(decision.source);
  }
  for (const source of sources) {
    if (!scopedEntry(root, source).stat?.isFile()) fail(`Evidence is not a regular in-target file: ${source}`);
  }
  const docs = scopedEntry(root, 'docs');
  const targetDocs = scopedEntry(root, output);
  const blocker = proposal.mode === 'read-only' ? 'Read-only proposal' :
    docs.status === 'link' || (docs.stat && !docs.stat.isDirectory()) ? 'docs is not a normal directory' :
      targetDocs.status !== 'missing' ? `${output} already exists; propose a manual merge` : null;
  const fingerprint = createHash('sha256').update(JSON.stringify({ root, files, proposal })).digest('hex');
  return { root, mode: proposal.mode, files, blocker, fingerprint, deferred: pending.deferred, proposal };
}

function guide(p) {
  const describe = ({ title, rule, why, source }) => `### ${title}\n\n${rule}\n\n理由：${why}${source ? `\n\n依据：\`${source}\`` : ''}`;
  return `# ${p.project} — UI/UX 约定\n\n${p.decisions.map(describe).join('\n\n')}\n\n## 验收\n\n${p.checks.map((c) => `- ${c}`).join('\n')}\n`;
}

export function apply(target, proposal, expectedFingerprint) {
  const preview = plan(target, proposal);
  if (preview.blocker) fail(preview.blocker);
  if (preview.fingerprint !== expectedFingerprint) fail('Proposal/target changed or approved preview fingerprint is missing');
  const profile = {
    schemaVersion: 1, project: proposal.project, category: proposal.category,
    facts: proposal.assessment.facts, capabilities: proposal.capabilities, deferred: preview.deferred, designGuide: 'docs/uiux/design-guide.md'
  };
  const bodies = [`${JSON.stringify(profile, null, 2)}\n`, guide(proposal)];
  // 独占创建产物目录；并行使用或已有项目规范都不会被覆盖。中途失败时保留已写内容，避免误删。
  const parent = path.join(preview.root, 'docs');
  if (scopedEntry(preview.root, 'docs').status === 'missing') mkdirSync(parent);
  if (!scopedEntry(preview.root, 'docs').stat?.isDirectory()) fail('docs is not a normal directory');
  mkdirSync(path.join(preview.root, ...output.split('/')));
  const written = [];
  try {
    for (const [index, file] of files.entries()) {
      if (!scopedEntry(preview.root, output).stat?.isDirectory()) fail(`${output} changed during write`);
      writeFileSync(path.join(preview.root, ...file.split('/')), bodies[index], { encoding: 'utf8', flag: 'wx' });
      written.push(file);
    }
  } catch (error) {
    throw new Error(`Write stopped; inspect ${output} before retry (${written.length} finished files): ${error.message}`);
  }
  return { root: preview.root, written };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  cli(() => {
    const [command, value, file, fingerprint, ...rest] = process.argv.slice(2);
    if (command === 'gaps' && value && !file) {
      const input = readJson(value);
      return gaps(input?.assessment ?? input);
    }
    if (command === 'preview' && value && file && !fingerprint) return plan(value, readJson(file));
    if (command === 'apply' && value && file && fingerprint && rest.length === 0) return apply(value, readJson(file), fingerprint);
    throw new Error('Usage: init.mjs gaps <assessment-or-proposal.json> | preview <target> <proposal.json> | apply <target> <proposal.json> <approvedFingerprint>');
  });
}
