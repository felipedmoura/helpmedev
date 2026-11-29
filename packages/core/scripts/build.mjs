// Builds dist/index.js (one ESM bundle) and dist/index.d.ts (declarations with the app's aliases rewritten).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'rolldown';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '../..');
const web = join(repo, 'web-ui/src');
const dist = join(root, 'dist');
const aliases = { _enums: join(web, 'enums'), _features: join(web, 'features'), _utils: join(web, 'utils') };

rmSync(dist, { recursive: true, force: true });

await build({
  input: join(root, 'src/index.ts'),
  platform: 'node',
  external: ['yaml', 'sql-formatter'],
  resolve: { alias: aliases },
  output: { dir: dist, format: 'esm', entryFileNames: 'index.js', sourcemap: false, minify: false },
});

execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', join(root, 'tsconfig.dts.json')], { stdio: 'inherit', cwd: root });

const types = join(dist, 'types');
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));

// Declarations mirror the app's folder layout; alias specifiers become relative paths inside that tree.
for (const file of walk(types).filter((path) => path.endsWith('.d.ts'))) {
  const source = readFileSync(file, 'utf8').replace(/(from\s+['"]|import\(['"])(_enums|_features|_utils)\/([^'"]+)(['"])/g, (_all, open, alias, rest, close) => {
    const target = join(types, relative(repo, join(aliases[alias], rest)));
    const path = relative(dirname(file), target).split('\\').join('/');

    return `${open}${path.startsWith('.') ? path : `./${path}`}${close}`;
  });

  writeFileSync(file, source);
}

const entry = join(types, 'packages/core/src/index.d.ts');

if (!existsSync(entry)) {
  throw new Error('index.d.ts was not emitted');
}

writeFileSync(join(dist, 'index.d.ts'), "export * from './types/packages/core/src/index.js';\n");
console.log('built', relative(root, dist));
