#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { cli, readJson } from './common.mjs';
import { install } from './install-project.mjs';

const usage = 'Usage: uiux-hub init [target-directory] [--apply]';
const help = `${usage}

Commands:
  init [target-directory]  Preview installation into the target or current directory

Options:
  --apply                 Write the Skill bundle after checking for conflicts
  -h, --help              Show this help
  -v, --version           Show the package version
`;
const args = process.argv.slice(2);
const helpRequested = (args.length === 1 && ['--help', '-h'].includes(args[0])) ||
  (args.length === 2 && args[0] === 'init' && ['--help', '-h'].includes(args[1]));

if (args.length === 0 || helpRequested) {
  process.stdout.write(help);
} else if (args.length === 1 && ['--version', '-v'].includes(args[0])) {
  const { version } = readJson(new URL('../package.json', import.meta.url));
  process.stdout.write(`${version}\n`);
} else {
  cli(() => {
    if (args[0] !== 'init') throw Error(usage);
    const { values, positionals } = parseArgs({
      args: args.slice(1),
      options: { apply: { type: 'boolean', default: false } },
      allowPositionals: true
    });
    if (positionals.length > 1) throw Error(usage);
    return install(positionals[0] ?? process.cwd(), values.apply);
  });
}
