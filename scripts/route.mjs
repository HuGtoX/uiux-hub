import { fileURLToPath, pathToFileURL } from 'node:url';
import { basename, join } from 'node:path';
import { cli, readJson, readStdinJson, scopedEntry, originalSkillRoot } from './common.mjs';

const hub = fileURLToPath(new URL('..', import.meta.url));
export const registry = readJson(new URL('../contracts/registry.json', import.meta.url));

function skillRoot(id) {
  return Object.hasOwn(registry.originalSkills, id) ? originalSkillRoot(hub) : hub;
}

export function checkRegistry() {
  const { skills, rules, focus, originalSkills, schemaVersion } = registry;
  if (schemaVersion !== 1) throw new Error('Unsupported registry schema');
  for (const [id, requirement] of Object.entries(originalSkills)) {
    if (!Object.hasOwn(skills, id) || typeof requirement.runtime !== 'string' || !requirement.runtime.trim()) throw Error(`Invalid original Skill registration: ${id}`);
  }
  for (const [id, location] of Object.entries(skills)) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) || basename(location) !== 'SKILL.md' ||
        location !== `.agents/skills/${id}/SKILL.md` || !scopedEntry(skillRoot(id), location).stat?.isFile()) {
      throw new Error(`Registry entry not available: ${id}`);
    }
  }
  for (const [intent, workflow] of Object.entries(rules)) {
    if (!Array.isArray(workflow) || new Set(workflow).size !== workflow.length ||
        workflow.some((id) => !Object.hasOwn(skills, id))) throw new Error(`Invalid rule: ${intent}`);
  }
  const slots = { 'after-init': 'uiux-project-init', 'before-implement': 'ui-implement', review: 'ui-verify' };
  for (const [kind, entry] of Object.entries(focus)) {
    if (!Object.hasOwn(skills, entry.skill) || !Object.hasOwn(slots, entry.slot) ||
        !Array.isArray(entry.intents) || !entry.intents.length || entry.intents.some((intent) =>
          !Object.hasOwn(rules, intent) || (!rules[intent].includes(slots[entry.slot]) &&
            !(entry.slot === 'review' && intent === 'review-only' && rules[intent].includes('ui-review'))))) {
      throw new Error(`Invalid specialized capability: ${kind}`);
    }
  }
  return Object.keys(skills);
}

const intentKeys = new Set(['intent', 'reason', 'reviewEvidence', 'focus']);

export function route(decision, available) {
  const registered = checkRegistry();
  if (!decision || typeof decision !== 'object' || Array.isArray(decision) ||
      Object.keys(decision).some((key) => !intentKeys.has(key)) ||
      !Object.hasOwn(registry.rules, decision.intent) ||
      typeof decision.reason !== 'string' || !decision.reason.trim()) {
    throw new Error('Expected a supported intent and a nonempty reason');
  }
  if (available === undefined) available = registered;
  if (!Array.isArray(available) || available.some((id) => !registered.includes(id))) {
    throw new Error('Availability must be a list of registered Skill IDs');
  }
  const { intent, reason, reviewEvidence } = decision;
  const selected = [...registry.rules[intent]];
  if (Object.hasOwn(decision, 'reviewEvidence')) {
    // 增加审查是有条件的补充，不能让模型用任意列表改掉跳过、只读或简单任务的边界。
    if (!['new-page', 'existing-ui'].includes(intent) ||
        typeof reviewEvidence !== 'string' || !reviewEvidence.trim()) {
      throw new Error('reviewEvidence only supplements a new-page or existing-ui plan');
    }
    selected.splice(selected.indexOf('ui-verify'), 0, 'ui-review');
  }
  let specialization;
  if (Object.hasOwn(decision, 'focus')) {
    const request = decision.focus;
    if (!request || typeof request !== 'object' || Array.isArray(request) ||
        Object.keys(request).some((key) => !['kind', 'evidence'].includes(key)) ||
        typeof request.kind !== 'string' || !Object.hasOwn(registry.focus, request.kind) ||
        typeof request.evidence !== 'string' || !request.evidence.trim()) {
      throw new Error('Expected one registered focus with concrete evidence');
    }
    const { skill, slot, intents } = registry.focus[request.kind];
    if (!intents.includes(intent)) throw new Error(`Focus ${request.kind} is not allowed for ${intent}`);
    // 审查类原版占用审查槽而不是追加一次通用审查；只读审查仍不引入实现步骤。
    if (slot === 'review') {
      const before = selected.indexOf('ui-review');
      selected.splice(before >= 0 ? before : selected.indexOf('ui-verify'), before >= 0 ? 1 : 0, skill);
    } else {
      const i = slot === 'after-init' ? selected.indexOf('uiux-project-init') + 1 : selected.indexOf('ui-implement');
      selected.splice(i, 0, skill);
    }
    specialization = { kind: request.kind, evidence: request.evidence.trim(), skill };
  }
  const missing = selected.filter((id) => !available.includes(id));
  const status = missing.length ? 'blocked' : intent === 'none' ? 'skip' : intent === 'unclear' ? 'clarify' : 'ready';
  return {
    intent, status, reason: reason.trim(),
    workflow: status === 'ready' ? selected.map((id) => ({
      id, file: Object.hasOwn(registry.originalSkills, id) ? join(skillRoot(id), registry.skills[id]) : registry.skills[id],
      ...(Object.hasOwn(registry.originalSkills, id) ? { original: true, runtime: registry.originalSkills[id].runtime } : {})
    })) : [],
    ...(missing.length ? { missing } : {}),
    ...(specialization ? { focus: specialization } : {}),
    ...(reviewEvidence ? { reviewEvidence: reviewEvidence.trim() } : {})
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  cli(() => {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--check') return { skills: checkRegistry() };
    if (args.length !== 0) throw new Error('Usage: route.mjs [--check]; read intent JSON from stdin');
    return route(readStdinJson());
  });
}
