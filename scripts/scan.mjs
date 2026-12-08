import { pathToFileURL } from 'node:url';
import { cli, readJson, rootDirectory, scopedEntry, relativeParts } from './common.mjs';

const markers = [
  'components.json', 'src/components/ui', 'src/styles/tokens.css', 'src/app/foundation/page.tsx',
  'src/app/chat/page.tsx', 'src/app/storyboards/page.tsx', 'app/page.tsx', 'index.html',
  'playwright.config.ts', 'playwright.config.mjs', 'playwright.rough-cut.config.ts'
];
const docs = ['README.md', 'AGENTS.md', 'docs/uiux', 'DESIGN.md', 'docs/design', 'pnpm-workspace.yaml'];
const dependencies = ['next', 'react', 'vue', 'svelte', 'tailwindcss', '@radix-ui/react-dialog',
  'lucide-react', 'sonner', 'motion', 'framer-motion', 'storybook', '@playwright/test', 'playwright'];

export function scan(target, app = '.') {
  const root = rootDirectory(target);
  if (app !== '.') {
    relativeParts(app);
    if (!scopedEntry(root, app).stat?.isDirectory()) throw new Error('App path must be a non-linked directory inside target');
  }
  const inApp = (rel) => app === '.' ? rel : `${app}/${rel}`;
  const manifest = inApp('package.json');
  const manifestEntry = scopedEntry(root, manifest);
  const warnings = [];
  const evidence = [];
  for (const rel of new Set([...docs, ...(app === '.' ? [] : [inApp('README.md'), inApp('AGENTS.md')]), ...markers.map(inApp), manifest])) {
    const entry = scopedEntry(root, rel);
    if (entry.status === 'present') evidence.push(rel);
    if (entry.status === 'link') warnings.push(`Skipped linked path: ${rel}`);
  }
  let packages = {};
  if (manifestEntry.stat?.isFile() && manifestEntry.stat.size <= 256 * 1024) {
    try {
      const data = readJson(manifestEntry.file);
      const declared = { ...data?.devDependencies, ...data?.dependencies };
      packages = Object.fromEntries(dependencies.filter((key) => typeof declared[key] === 'string')
        .map((key) => [key, { declared: declared[key], source: manifest }]));
    } catch {
      warnings.push(`Unable to parse manifest: ${manifest}`);
    }
  } else if (manifestEntry.stat) warnings.push(`Manifest not read: ${manifest}`);
  return { root, app, evidence, packages, warnings, limits: 'Known markers only; not product, runtime, or deployment verification.' };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  cli(() => {
    const args = process.argv.slice(2);
    if (args.length < 1 || args.length > 2) throw new Error('Usage: scan.mjs <target> [app-relative-path]');
    return scan(...args);
  });
}
